import apiClient from './apiClient';

export const turfApi = {
  getDhakaZones: () => apiClient.get('/turfs/zones'),

  getTurfs: (params = {}) => apiClient.get('/turfs', { params }),

  getMapPins: (params = {}) => apiClient.get('/turfs/map-pins', { params }),

  getTurfById: (id, params = {}) => apiClient.get(`/turfs/${id}`, { params }),
};

export default turfApi;
