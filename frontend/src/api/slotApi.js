import apiClient from './apiClient';

export const slotApi = {
  getTurfSlots: (params = {}) => apiClient.get('/slots', { params }),
  holdSlot: (data) => apiClient.post('/slots/hold', data),
};

export default slotApi;