import { GoogleGenAI, Type } from '@google/genai';
import { json, readJson, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, currentMembership } from '../../server/payments/store.mjs';

const questionSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      prompt: { type: Type.STRING },
      choices: { type: Type.ARRAY, items: { type: Type.STRING } },
      answer: { type: Type.INTEGER },
      explanation: { type: Type.STRING },
    },
    required: ['prompt', 'choices', 'answer', 'explanation'],
  },
};

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    weakTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
    summary: { type: Type.STRING },
  },
  required: ['weakTopics', 'summary'],
};

const recommendationSchema = {
  type: Type.OBJECT,
  properties: {
    videos: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, url: { type: Type.STRING } }, required: ['title', 'url'] } },
    books: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, author: { type: Type.STRING } }, required: ['title', 'author'] } },
  },
  required: ['videos', 'books'],
};

function validText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

async function generate(prompt, schema) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');
  const ai = new GoogleGenAI({ apiKey: key });
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
    config: { responseMimeType: 'application/json', responseSchema: schema },
  });
  return JSON.parse(response.text || 'null');
}

async function generateTutorResponse(conversation) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');
  const ai = new GoogleGenAI({ apiKey: key });
  const recentConversation = conversation.slice(-16).map(({ role, content }) =>
    `${role === 'user' ? 'Student' : 'Tutor'}: ${content}`
  ).join('\n\n');
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: `You are the iWanPass AI tutor, a patient and encouraging exam-preparation tutor. Help secondary-school students understand concepts clearly, show reasoning in small steps, and use examples when helpful. Keep answers focused and readable. If a question is ambiguous, ask one short clarifying question. Never invent exam facts or claim certainty when unsure.\n\nConversation so far:\n${recentConversation}\n\nTutor:`,
  });
  return response.text?.trim();
}

export async function POST(request) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: 'Sign in to use AI study tools.' }, 401);
    let body;
    try { body = await readJson(request, 60_000); }
    catch { return json({ error: 'Invalid AI request.' }, 400); }
    const membership = await currentMembership(user);
    if (body?.action === 'tutor' && !membership.paidActive) {
      return json({ error: 'AI Tutor requires an active paid exam plan.', upgradeRequired: true }, 403);
    }
    if (!membership.active) return json({ error: 'Subscribe to use study tools.', upgradeRequired: true }, 403);

    if (body?.action === 'topic' || body?.action === 'pdf') {
      if (!membership.trialActive && !membership.paidActive) {
        return json({ error: 'AI-generated and PDF quizzes require an active trial or exam plan.', upgradeRequired: true }, 403);
      }
      const count = Number(body.numQuestions);
      if (!Number.isInteger(count) || count < 1 || count > 30) return json({ error: 'Choose 1 to 30 questions.' }, 400);
      const source = body.action === 'topic' ? body.topic : body.pdfContent;
      if (!validText(source, body.action === 'topic' ? 120 : 50_000)) return json({ error: 'Invalid quiz source.' }, 400);
      const prompt = body.action === 'topic'
        ? `Generate ${count} high-school exam-style multiple-choice questions about "${source}". Each question must have four choices, a zero-based correct answer index, and a brief explanation.`
        : `Generate ${count} high-school exam-style multiple-choice questions based only on the following PDF text. Each question must have four choices, a zero-based correct answer index, and a brief explanation.\n\n${source}`;
      const questions = await generate(prompt, questionSchema);
      if (!Array.isArray(questions) || questions.length === 0 || questions.some((q) => !validText(q.prompt, 2_000) || !Array.isArray(q.choices) || q.choices.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3)) {
        throw new Error('AI returned invalid questions');
      }
      return json(questions);
    }

    if (body?.action === 'analysis') {
      const answers = body.incorrectAnswers;
      if (!Array.isArray(answers) || answers.length > 30 || answers.some((item) => !validText(item.question, 2_000) || !validText(item.correctAnswer, 500))) {
        return json({ error: 'Invalid quiz answers.' }, 400);
      }
      if (answers.length === 0) return json({ weakTopics: [], summary: 'Excellent work! You answered all questions correctly. Keep up the great practice.' });
      const prompt = `Analyze these incorrect high-school quiz answers. Identify weak topics and give a constructive summary.\n${answers.map((a) => `Question: ${a.question}\nCorrect answer: ${a.correctAnswer}\nStudent answer: ${String(a.studentAnswer || 'Unanswered').slice(0, 500)}\nExplanation: ${String(a.explanation || '').slice(0, 1_000)}`).join('\n\n')}`;
      const analysis = await generate(prompt, analysisSchema);
      if (!analysis || !Array.isArray(analysis.weakTopics) || typeof analysis.summary !== 'string') throw new Error('AI returned invalid analysis');
      return json(analysis);
    }

    if (body?.action === 'recommendations') {
      const topics = body.weakTopics;
      if (!Array.isArray(topics) || topics.length > 20 || topics.some((topic) => !validText(topic, 100))) {
        return json({ error: 'Invalid topics.' }, 400);
      }
      if (topics.length === 0) return json({ videos: [], books: [] });
      const recommendations = await generate(`Recommend 3-5 YouTube search topics and 2-3 books for these weak high-school subjects: ${topics.join(', ')}. Return YouTube search URLs for videos.`, recommendationSchema);
      if (!recommendations || !Array.isArray(recommendations.videos) || !Array.isArray(recommendations.books)) throw new Error('AI returned invalid recommendations');
      return json(recommendations);
    }

    if (body?.action === 'tutor') {
      const conversation = body.conversation;
      if (!Array.isArray(conversation) || conversation.length === 0 || conversation.length > 32
        || conversation.some((turn) => !turn || !['user', 'assistant'].includes(turn.role) || !validText(turn.content, 4_000))
        || conversation.reduce((total, turn) => total + turn.content.length, 0) > 16_000
        || conversation.at(-1)?.role !== 'user') {
        return json({ error: 'Invalid tutor conversation.' }, 400);
      }
      const response = await generateTutorResponse(conversation);
      if (!validText(response, 8_000)) throw new Error('AI returned an invalid tutor response');
      return json({ response });
    }

    return json({ error: 'Unknown AI action.' }, 400);
  } catch (error) {
    return serverError(error);
  }
}
