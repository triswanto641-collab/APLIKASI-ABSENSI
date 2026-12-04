import {
  createCorsPreflightResponse,
  handleHealthRequest,
  type CfGeminiEnv,
} from '../../shared/cloudflareGemini';

export const onRequest = (context: {
  request: Request;
  env: CfGeminiEnv;
}): Response => {
  if (context.request.method === 'OPTIONS') {
    return createCorsPreflightResponse();
  }
  return handleHealthRequest(context.env);
};
