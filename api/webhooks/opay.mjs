import { processWebhook } from '../../server/payments/webhooks.mjs';

export function POST(request) { return processWebhook('opay', request); }
