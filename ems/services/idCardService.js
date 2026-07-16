import axios from "axios";
import { API_BASE_URL } from "../config/apiConfig";

const API_URL = `${API_BASE_URL}/idcard`;

export const verifyIdCardToken = async (token) => {
  const response = await axios.get(`${API_URL}/verify/${token}`);
  return response.data;
};

export const generateIdCardOtp = async (data) => {
  const response = await axios.post(`${API_URL}/otp/generate`, data);
  return response.data;
};

export const validateIdCardOtp = async (data) => {
  const response = await axios.post(`${API_URL}/otp/verify`, data);
  return response.data;
};

export const adminPreviewIdCard = async (employeeId) => {
  const response = await axios.get(`${API_URL}/admin/preview/${employeeId}`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });
  return response.data;
};

export const adminGenerateIdCardToken = async (employeeId) => {
  const response = await axios.post(`${API_URL}/admin/generate/${employeeId}`, {}, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });
  return response.data;
};

export const adminRevokeIdCardToken = async (employeeId) => {
  const response = await axios.post(`${API_URL}/admin/revoke/${employeeId}`, {}, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });
  return response.data;
};
