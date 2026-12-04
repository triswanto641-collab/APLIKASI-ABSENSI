import {
  handleGenerateModulRequest,
  type CfGeminiEnv,
} from '../../shared/cloudflareGemini';

export const onRequest = (context: {
  request: Request;
  env: CfGeminiEnv;
}): Promise<Response> => {
  return handleGenerateModulRequest(context.request, context.env);
};
