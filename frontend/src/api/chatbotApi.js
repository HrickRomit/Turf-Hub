import apiClient from './apiClient';

export const chatbotApi = {
  sendMessage: ({ message, history }) =>
    apiClient.post('/chatbot/message', { message, history }),
};

export default chatbotApi;
