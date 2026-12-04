import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export const RETAIL_APP_URL =
  import.meta.env.VITE_RETAIL_URL || 'http://localhost:5174';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface SubmitLeadPayload {
  leadType: 'CONSULTATION' | 'PRODUCT_DEMO' | 'CONTACT' | 'PARTNERSHIP';
  fullName: string;
  businessName: string;
  mobile: string;
  email: string;
  city: string;
  businessCategory?: string;
  outletsCount?: number;
  serviceInterest?: string;
  message?: string;
  sourcePage?: string;
}

export async function submitLead(payload: SubmitLeadPayload) {
  const res = await apiClient.post('/public/leads', payload);
  return res.data;
}
