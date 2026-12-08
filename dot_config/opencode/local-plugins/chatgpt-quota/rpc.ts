import { Rpc } from '@opencode/plugin/rpc';

export const QuotaRpc = Rpc.define({
  id: 'chatgpt-quota',
  methods: {
    read: {
      input: { type: 'object', properties: {}, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['ready', 'signed_out', 'unavailable', 'error'] },
          plan: { anyOf: [{ type: 'string' }, { type: 'null' }] },
          updatedAt: { type: 'number' },
          message: { type: 'string' },
          windows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                bucket: { type: 'string' },
                durationMinutes: { type: 'number', exclusiveMinimum: 0 },
                remainingPercent: { type: 'number', minimum: 0, maximum: 100 },
                resetsAt: { anyOf: [{ type: 'number' }, { type: 'null' }] },
              },
              required: ['bucket', 'durationMinutes', 'remainingPercent', 'resetsAt'],
              additionalProperties: false,
            },
          },
        },
        required: ['status', 'plan', 'updatedAt', 'message', 'windows'],
        additionalProperties: false,
      },
    },
  },
  events: {},
});

// Contrato público del plugin local relevo-contexto de SAAM.
const tokenControlRequest = {
  type: 'object',
  properties: { sessionID: { type: 'string' } },
  required: ['sessionID'],
  additionalProperties: false,
} as const;

export const TokenControlRpc = Rpc.define({
  id: 'saam-token-control',
  methods: {
    status: {
      input: tokenControlRequest,
      output: {
        type: 'object',
        properties: { status: { type: 'string', enum: ['inactive', 'active', 'paused'] } },
        required: ['status'],
        additionalProperties: false,
      },
    },
  },
  events: { changed: { schema: tokenControlRequest } },
});
