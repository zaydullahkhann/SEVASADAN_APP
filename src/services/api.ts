import { apiClient } from './apiClient';

/**
 * AUTH API SERVICE
 */
export const authApi = {
  /**
   * Login for Doctor, Desk Staff, and Admin (Email/Password)
   */
  async login(emailOrPhone: string, password: string) {
    return apiClient.post<{
      user: {
        id: string;
        name: string;
        email: string;
        role: 'ADMIN' | 'DOCTOR' | 'PATIENT' | 'STAFF';
        branch?: string;
        branchId?: string;
        patientId?: string;
      };
      accessToken: string;
      refreshToken?: string;
    }>('/auth/login', {
      email: emailOrPhone,
      password,
    });
  },

  /**
   * Send Patient OTP to Email or Phone
   */
  async sendPatientOtp(identifier: string) {
    return apiClient.post<{ email: string }>('/auth/patient/send-otp', {
      email: identifier,
      identifier,
    });
  },

  /**
   * Verify Patient OTP
   */
  async verifyPatientOtp(data: {
    identifier: string;
    otp: string;
    name?: string;
    referralCode?: string;
  }) {
    return apiClient.post<{
      user: {
        id: string;
        name: string;
        phone?: string;
        email?: string;
        patientId?: string;
        role: 'PATIENT';
      };
      isNew: boolean;
      accessToken: string;
      refreshToken?: string;
    }>('/auth/patient/verify-otp', {
      email: data.identifier,
      identifier: data.identifier,
      otp: data.otp,
      name: data.name,
      referralCode: data.referralCode,
    });
  },

  /**
   * Refresh Token
   */
  async refresh(refreshToken?: string) {
    return apiClient.post<{
      user: any;
      accessToken: string;
      refreshToken?: string;
    }>('/auth/refresh', refreshToken ? { refreshToken } : undefined);
  },

  /**
   * Logout
   */
  async logout() {
    return apiClient.post('/auth/logout');
  },

  /**
   * Create Initial Admin (Setup)
   */
  async createAdmin(data: { name: string; email: string; password: string }) {
    return apiClient.post('/auth/create-admin', data);
  },
};

/**
 * PUBLIC CATALOG API SERVICE
 */
export const publicApi = {
  async getBranches() {
    return apiClient.get<{ branches: any[] }>('/public/branches');
  },

  async getDoctors(branchId?: string) {
    const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return apiClient.get<{ doctors: any[] }>(`/public/doctors${query}`);
  },

  async getCareServices(category?: string) {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return apiClient.get<{ services: any[] }>(`/public/care-services${query}`);
  },

  async getArticles(category?: string) {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return apiClient.get<{ articles: any[] }>(`/public/articles${query}`);
  },

  async getArticleById(id: string) {
    return apiClient.get<{ article: any }>(`/public/articles/${id}`);
  },
};

/**
 * PATIENT PORTAL API SERVICE
 */
export const patientApi = {
  async getProfile() {
    return apiClient.get<{ user: any }>('/patient/me');
  },

  async getAppointments() {
    return apiClient.get<{ appointments: any[] }>('/patient/appointments');
  },

  async bookAppointment(data: {
    doctorId: string;
    branchId?: string;
    bookingMode: 'PHYSICAL' | 'VIRTUAL' | 'ONLINE';
    appointmentDate: string;
    timeSlot: string;
    symptoms: string[] | string;
    medicalConcerns?: string;
    couponCode?: string;
    useWalletBalance?: boolean;
    paymentMode: 'CASH' | 'ONLINE' | 'ONLINE_UPI';
    patientName?: string;
    patientAge?: number | string;
    patientGender?: string;
    patientClassification?: string;
    documents?: any[];
  } | FormData) {
    return apiClient.post<{
      appointment: any;
      razorpayOrderId?: string;
      razorpayKeyId?: string;
      amount?: number;
      currency?: string;
    }>('/appointments/book', data);
  },

  async verifyPayment(data: {
    appointmentId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    return apiClient.post<{ appointment: any }>('/appointments/verify-payment', data);
  },

  async rescheduleAppointment(id: string, date: string, timeSlot: string) {
    return apiClient.put<{ appointment: any }>(`/patient/appointments/${id}/reschedule`, {
      date,
      timeSlot,
    });
  },

  async cancelAppointment(id: string, reason?: string) {
    return apiClient.put<{ appointment: any }>(`/patient/appointments/${id}/cancel`, {
      reason,
    });
  },

  async joinVideoCall(appointmentId: string) {
    return apiClient.get<{ token: string; roomName: string; url: string }>(
      `/patient/appointments/${appointmentId}/join-video`
    );
  },

  async createCareServiceOrder(serviceId: string) {
    return apiClient.post<{ order: any; razorpayOrderId?: string }>(
      '/patient/care-services/checkout',
      { serviceId }
    );
  },

  async getCareServiceOrders() {
    return apiClient.get<{ orders: any[] }>('/patient/care-services/orders');
  },

  async getPrescriptions() {
    return apiClient.get<{ prescriptions: any[] }>('/patient/prescriptions').catch(() => ({ prescriptions: [] }));
  },
};

/**
 * DOCTOR PORTAL API SERVICE
 */
export const doctorApi = {
  async getProfile() {
    return apiClient.get<{ user: any }>('/doctor/me');
  },

  async getQueue(status?: string, date?: string) {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (date) params.append('date', date);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get<{ appointments: any[] }>(`/doctor/appointments${qs}`);
  },

  async getPastPatients() {
    return apiClient.get<{ pastPatients: any[]; totalCount: number }>('/doctor/past-patients');
  },

  async updateAppointmentStatus(
    id: string,
    status: 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  ) {
    return apiClient.put<{ appointment: any }>(`/doctor/appointments/${id}/status`, { status });
  },

  async writePrescription(id: string, prescriptionData: any) {
    return apiClient.put<{ appointment: any }>(
      `/doctor/appointments/${id}/prescription`,
      prescriptionData
    );
  },

  async joinVideoCall(appointmentId: string) {
    return apiClient.get<{ token: string; roomName: string; url: string }>(
      `/doctor/appointments/${appointmentId}/join-video`
    );
  },

  async getCareServices(category?: string) {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return apiClient.get<{ services: any[] }>(`/doctor/care-services${query}`);
  },

  async createCareService(data: {
    name: string;
    description?: string;
    category: 'PHARMACY' | 'DIAGNOSTICS' | 'LABORATORY';
    price: number;
  }) {
    return apiClient.post<{ service: any }>('/doctor/care-services', data);
  },

  async updateCareService(id: string, data: any) {
    return apiClient.put<{ service: any }>(`/doctor/care-services/${id}`, data);
  },

  async deleteCareService(id: string) {
    return apiClient.delete(`/doctor/care-services/${id}`);
  },

  async getArticles() {
    return apiClient.get<{ articles: any[] }>('/doctor/articles');
  },

  async createArticle(data: {
    title: string;
    category: string;
    readTime?: string;
    excerpt: string;
    content: string;
  }) {
    return apiClient.post<{ article: any }>('/doctor/articles', data);
  },

  async updateArticle(id: string, data: any) {
    return apiClient.put<{ article: any }>(`/doctor/articles/${id}`, data);
  },

  async deleteArticle(id: string) {
    return apiClient.delete(`/doctor/articles/${id}`);
  },
};

/**
 * STAFF PORTAL API SERVICE
 */
export const staffApi = {
  async getProfile() {
    return apiClient.get<{ user: any }>('/staff/me');
  },

  async getDashboard() {
    return apiClient.get<{
      waitingQueue: number;
      insideConsultation: number;
      completedToday: number;
      activeDoctors: number;
    }>('/staff/dashboard');
  },

  async getLiveQueue() {
    return apiClient.get<{ queue: any[] }>('/staff/queue');
  },

  async getDoctorOfflineAppointments(doctorId: string, date?: string) {
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiClient.get<{ appointments: any[] }>(
      `/staff/doctors/${doctorId}/offline-appointments${query}`
    );
  },

  async bookWalkIn(data: {
    phone: string;
    name: string;
    age?: string | number;
    doctorId: string;
    timeSlot: string;
    fee?: number;
    paymentMode?: 'CASH' | 'ONLINE';
  }) {
    return apiClient.post<{ appointment: any; patient: any }>('/staff/appointments/walkin', data);
  },

  async updateAppointmentStatus(
    id: string,
    status: 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  ) {
    return apiClient.put<{ appointment: any }>(`/staff/appointments/${id}/status`, { status });
  },
};

/**
 * ADMIN PORTAL API SERVICE
 */
export const adminApi = {
  async getProfile() {
    return apiClient.get<{ user: any }>('/admin/me');
  },

  async getDashboardStats(startDate?: string, endDate?: string) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get<{
      totalNetworkRevenue: number;
      onlineRevenue: number;
      cashRevenue: number;
      totalConsultations: number;
      totalBookedAppointments: number;
      totalRescheduledAppointments: number;
      totalCancelledAppointments: number;
      totalConfirmedAppointments: number;
      totalCompletedAppointments: number;
      activeBranchesCount: number;
      activeDoctorsCount: number;
    }>(`/admin/dashboard-stats${qs}`);
  },

  async getRevenueAudit(startDate?: string, endDate?: string) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get<{
      totalGrossRevenue: number;
      onlineCollections: number;
      offlineCash: number;
      doctorPerformance: any[];
    }>(`/admin/revenue-audit${qs}`);
  },

  async getTransactions(startDate?: string, endDate?: string) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get<{ transactions: any[] }>(`/admin/transactions${qs}`);
  },

  async getEmrLogs() {
    return apiClient.get<{ logs: any[] }>('/admin/emr-logs');
  },

  async getDoctors(search?: string) {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiClient.get<{ doctors: any[] }>(`/admin/doctors${query}`);
  },

  async createDoctor(data: any) {
    return apiClient.post<{ doctor: any }>('/admin/doctors', data);
  },

  async updateDoctor(id: string, data: any) {
    return apiClient.put<{ doctor: any }>(`/admin/doctors/${id}`, data);
  },

  async deleteDoctor(id: string) {
    return apiClient.delete(`/admin/doctors/${id}`);
  },

  async getStaff(search?: string) {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiClient.get<{ staff: any[] }>(`/admin/staff${query}`);
  },

  async createStaff(data: any) {
    return apiClient.post<{ staff: any }>('/admin/staff', data);
  },

  async updateStaff(id: string, data: any) {
    return apiClient.put<{ staff: any }>(`/admin/staff/${id}`, data);
  },

  async deleteStaff(id: string) {
    return apiClient.delete(`/admin/staff/${id}`);
  },

  async getPatients(search?: string, date?: string) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (date) params.append('date', date);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get<{ patients: any[] }>(`/admin/patients${qs}`);
  },

  async getCareServices() {
    return apiClient.get<any[]>('/admin/care-services');
  },

  async createCareService(data: any) {
    return apiClient.post('/admin/care-services', data);
  },

  async updateCareService(id: string, data: any) {
    return apiClient.put(`/admin/care-services/${id}`, data);
  },

  async deleteCareService(id: string) {
    return apiClient.delete(`/admin/care-services/${id}`);
  },

  async getSettings() {
    return apiClient.get<{ settings: Record<string, any> }>('/admin/settings');
  },

  async updateSettings(settings: Record<string, any>) {
    return apiClient.put('/admin/settings', settings);
  },
};

/**
 * BRANCH MANAGEMENT API SERVICE (ADMIN)
 */
export const branchApi = {
  async getBranches() {
    return apiClient.get<{ branches: any[] }>('/branches');
  },

  async searchBranches(query: string) {
    return apiClient.get<{ branches: any[] }>(`/branches/search?q=${encodeURIComponent(query)}`);
  },

  async getBranchById(id: string) {
    return apiClient.get<{ branch: any }>(`/branches/${id}`);
  },

  async createBranch(data: any) {
    return apiClient.post<{ branch: any }>('/branches', data);
  },

  async updateBranch(id: string, data: any) {
    return apiClient.put<{ branch: any }>(`/branches/${id}`, data);
  },

  async deleteBranch(id: string) {
    return apiClient.delete(`/branches/${id}`);
  },
};

/**
 * REFERRAL API SERVICE
 */
export const referralApi = {
  async getDashboard() {
    return apiClient.get<{
      referralCode: string;
      totalReferrals: number;
      totalEarnings: number;
      pendingRewards: number;
      history: any[];
    }>('/referral/dashboard');
  },
};

