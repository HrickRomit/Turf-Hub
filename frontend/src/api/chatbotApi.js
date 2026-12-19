import apiClient from './apiClient';

export const chatbotApi = {
  sendMessage: ({ message, history }) =>
    apiClient.post('/chatbot/message', { message, history }),
  runAction: ({ action, payload = {} }) =>
    apiClient.post('/chatbot/action', { action, payload }),
};

export default chatbotApi;
