"use client";

import { useState, useEffect } from 'react';
import { verifyIdCardToken, generateIdCardOtp, validateIdCardOtp } from '../../../services/idCardService';
import { useParams } from 'next/navigation';
import { SERVER_BASE_URL } from '../../../config/apiConfig';

export default function VerifyIDCardPage() {
  const params = useParams();
  const token = params.token;

  const [step, setStep] = useState(1); // 1: Initial/Form, 2: OTP, 3: Success

  const getImageUrl = (image) => {
    if (!image) return "";
    
    let cleanPath = image;
    if (image.startsWith("http")) {
      try {
        const url = new URL(image);
        if (url.hostname.includes("localhost") || url.hostname.includes("127.0.0.1")) {
          const uploadsIdx = url.pathname.indexOf("/uploads/");
          if (uploadsIdx !== -1) {
            cleanPath = url.pathname.slice(uploadsIdx + 1);
          } else {
            cleanPath = url.pathname.split("/").pop();
          }
        } else {
          return image;
        }
      } catch (e) {
        cleanPath = image.split("/").pop();
      }
    }
    
    const cleanPathStr = cleanPath.startsWith("/") ? cleanPath.slice(1) : cleanPath;
    if (cleanPathStr.startsWith("uploads/")) {
      return `${SERVER_BASE_URL}/${cleanPathStr}`;
    }
    return `${SERVER_BASE_URL}/uploads/${cleanPathStr}`;
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [formData, setFormData] = useState({
    requesterName: '',
    requesterEmail: '',
    reason: ''
  });

  const [otp, setOtp] = useState('');
  const [employeeData, setEmployeeData] = useState(null);

  useEffect(() => {
    if (token) {
      checkToken();
    }
  }, [token]);

  const checkToken = async () => {
    try {
      await verifyIdCardToken(token);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.message || "Invalid or expired token.");
      setLoading(false);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await generateIdCardOtp({ token, ...formData });
      setSuccessMsg(res.message);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await validateIdCardOtp({ token, requesterEmail: formData.requesterEmail, otp });
      setEmployeeData(res.employee);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to verify OTP.");
    } finally {
      setLoading(false);
    }
  };

  if (loading && step === 1 && !error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error && step === 1) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Access Denied</h2>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-xl shadow-lg">

        {/* Header */}
        <div className="text-center">
          <h2 className="text-3xl font-extrabold text-gray-900">ID Verification</h2>
          <p className="mt-2 text-sm text-gray-600">
            {step === 1 && "Please enter your details to request access."}
            {step === 2 && "Enter the OTP sent to your email address."}
            {step === 3 && "Verification Successful"}
          </p>
        </div>

        {error && step !== 1 && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4">
            <div className="flex">
              <div className="ml-3"><p className="text-sm text-red-700">{error}</p></div>
            </div>
          </div>
        )}

        {successMsg && step === 2 && (
          <div className="bg-green-50 border-l-4 border-green-400 p-4 mb-4">
            <div className="flex">
              <div className="ml-3"><p className="text-sm text-green-700">{successMsg}</p></div>
            </div>
          </div>
        )}

        {/* Step 1: Request OTP */}
        {step === 1 && (
          <form className="mt-8 space-y-6" onSubmit={handleRequestOtp}>
            <div className="rounded-md shadow-sm -space-y-px">
              <div className="mb-4">
                <label htmlFor="requesterName" className="block text-sm font-medium text-gray-700">Full Name</label>
                <input id="requesterName" name="requesterName" type="text" required value={formData.requesterName} onChange={handleFormChange} className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary focus:z-10 sm:text-sm mt-1" placeholder="Enter your full name" />
              </div>
              <div className="mb-4">
                <label htmlFor="requesterEmail" className="block text-sm font-medium text-gray-700">Email Address</label>
                <input id="requesterEmail" name="requesterEmail" type="email" required value={formData.requesterEmail} onChange={handleFormChange} className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary focus:z-10 sm:text-sm mt-1" placeholder="Enter your email address" />
                <p className="mt-1 text-xs text-gray-500">Enter your email address to receive a verification OTP.</p>
              </div>
              <div className="mb-4">
                <label htmlFor="reason" className="block text-sm font-medium text-gray-700">Reason for Access</label>
                <select id="reason" name="reason" required value={formData.reason} onChange={handleFormChange} className="appearance-none relative block w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary focus:z-10 sm:text-sm mt-1">
                  <option value="">Select a reason</option>
                  <option value="Security Check">Security Check</option>
                  <option value="Emergency Situation">Emergency Situation</option>
                  <option value="Identity Verification">Identity Verification</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <button type="submit" disabled={loading} className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50">
                {loading ? 'Sending...' : 'Send OTP to Email'}
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Verify OTP */}
        {step === 2 && (
          <form className="mt-8 space-y-6" onSubmit={handleVerifyOtp}>
            <div className="rounded-md shadow-sm -space-y-px">
              <div>
                <label htmlFor="otp" className="sr-only">OTP</label>
                <input id="otp" name="otp" type="text" required value={otp} onChange={(e) => setOtp(e.target.value)} className="appearance-none rounded-md relative block w-full px-3 py-3 border border-gray-300 placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-primary focus:border-primary focus:z-10 sm:text-sm text-center text-2xl tracking-widest" placeholder="• • • • • •" maxLength="6" />
              </div>
              <p className="mt-2 text-xs text-center text-gray-500">Check your inbox at <strong>{formData.requesterEmail}</strong>. The OTP expires in 5 minutes.</p>
            </div>

            <div>
              <button type="submit" disabled={loading || otp.length < 6} className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50">
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
            </div>
            <div className="text-center mt-4">
              <button type="button" onClick={() => { setStep(1); setOtp(''); setError(''); setSuccessMsg(''); }} className="text-sm text-primary hover:text-primary/80 font-medium">Change Email Address</button>
            </div>
          </form>
        )}

        {/* Step 3: Success Data View */}
        {step === 3 && employeeData && (
          <div className="mt-6 border-t border-gray-200 pt-6">
            <div className="flex flex-col items-center">
              <div className="h-24 w-24 rounded-full overflow-hidden border-4 border-primary shadow-md mb-4">
                {employeeData.image ? (
                  <img src={getImageUrl(employeeData.image)} alt={employeeData.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full bg-gray-200 flex items-center justify-center text-gray-400">No Photo</div>
                )}
              </div>
              <h3 className="text-xl font-bold text-gray-900">{employeeData.name}</h3>
              <p className="text-primary font-medium mb-1">{employeeData.department}</p>
              <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 mb-6 capitalize">
                {employeeData.status?.toLowerCase() || 'Active'} Employee
              </div>
            </div>

            <dl className="mt-2 divide-y divide-gray-200">
              <div className="py-3 flex justify-between">
                <dt className="text-sm font-medium text-gray-500">Employee ID</dt>
                <dd className="text-sm text-gray-900 font-semibold">{employeeData.employeeId}</dd>
              </div>
              <div className="py-3 flex justify-between">
                <dt className="text-sm font-medium text-gray-500">Blood Group</dt>
                <dd className="text-sm text-red-600 font-bold">{employeeData.bloodGroup}</dd>
              </div>
              <div className="py-3 flex justify-between">
                <dt className="text-sm font-medium text-gray-500">Parent's Name</dt>
                <dd className="text-sm text-gray-900 font-semibold">{employeeData.parentName}</dd>
              </div>
              <div className="py-3 flex justify-between">
                <dt className="text-sm font-medium text-gray-500">Emergency Contact</dt>
                <dd className="text-sm text-gray-900 font-semibold">{employeeData.emergencyContact}</dd>
              </div>
            </dl>

            <div className="mt-8 text-center bg-gray-50 p-4 rounded-lg border border-gray-200 text-xs text-gray-500">
              <p>This information is officially verified by AKOODE HRMS.</p>
              <p className="mt-1">Generated at {new Date().toLocaleString()}</p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
