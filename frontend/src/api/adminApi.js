import apiClient from './apiClient';

export const adminApi = {
  getDashboard: () => apiClient.get('/admin/dashboard'),

  getPendingTurfs: (params = {}) =>
    apiClient.get('/admin/pending-turfs', { params }),

  verifyTurf: ({ turfId, status, rejectionReason = '' }) =>
    apiClient.patch('/admin/verify-turf', { turfId, status, rejectionReason }),

  getControls: (params = {}) =>
    apiClient.get('/admin/controls', { params }),

  toggleBan: ({ targetEntity, entityId, state, reason = '' }) =>
    apiClient.patch('/admin/toggle-ban', { targetEntity, entityId, state, reason }),

  getLogs: (params = {}) =>
    apiClient.get('/admin/logs', { params }),

  dismissFlaggedReview: (reviewId) =>
    apiClient.patch(`/admin/reviews/${reviewId}`),

  deleteFlaggedReview: (reviewId) =>
    apiClient.delete(`/admin/reviews/${reviewId}`),
};

export default adminApi;
