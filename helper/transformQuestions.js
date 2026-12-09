import { v4 as uuidv4 } from 'uuid';

export function transformQuestions(jsonData) {
  const newId = uuidv4();
  const sourceQuestions = Array.isArray(jsonData) ? jsonData : jsonData?.data;
  if (!Array.isArray(sourceQuestions)) throw new Error('Past-question response did not contain a question list.');

  const questions = sourceQuestions.map((q) => {
    const rawOptions = q.options ?? {};
    const optionEntries = Array.isArray(rawOptions)
      ? rawOptions.map((option, index) => [option?.id ?? String(index), option?.value ?? option])
      : Object.entries(rawOptions);
    const optionsArray = optionEntries.map(([, value]) => typeof value === 'string' ? value : String(value ?? ''));
    const optionKeys = optionEntries.map(([key]) => String(key));
    const correctAnswer = q.correctAnswer ?? q.answer;
    let correctIndex = optionsArray.findIndex((option) => option === correctAnswer);

    if (correctIndex === -1) {
      correctIndex = optionKeys.findIndex((key) => key.toLowerCase() === String(correctAnswer).toLowerCase());
    }
    if (correctIndex === -1 && typeof correctAnswer === 'string') {
      const answerLetter = correctAnswer.toLowerCase().replace(/^option_/, '');
      correctIndex = optionKeys.findIndex((key, index) => key.toLowerCase() === answerLetter || key.toLowerCase() === `option_${answerLetter}` || String.fromCharCode(97 + index) === answerLetter);
    }
    if (correctIndex === -1 && Number.isInteger(correctAnswer) && correctAnswer >= 0 && correctAnswer < optionsArray.length) {
      correctIndex = correctAnswer;
    }
    if (correctIndex === -1) console.warn(`Answer not found for: ${q.questionText ?? q.question}`);

    return {
      id: uuidv4(),
      prompt: q.questionText ?? q.question ?? '',
      imageUrl: q.imageUrl ?? q.image ?? undefined,
      choices: optionsArray,
      answer: correctIndex,
      explanation: q.solution ?? q.explanation ?? "No explanation provided."
    };
  });

return {
    id: newId,
    questions
};

}
