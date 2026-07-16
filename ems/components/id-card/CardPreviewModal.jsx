import React, { useRef, useState, useEffect } from 'react';
import FrontCard from './FrontCard';
import BackCard from './BackCard';
import { useReactToPrint } from 'react-to-print';
import { adminPreviewIdCard, adminGenerateIdCardToken, adminRevokeIdCardToken } from '../../services/idCardService';

const CardPreviewModal = ({ employeeId, isOpen, onClose }) => {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [photoScale, setPhotoScale] = useState(1);
  const [hidePhoto, setHidePhoto] = useState(false);
  const [localImage, setLocalImage] = useState(null);
  const frontRef = useRef(null);
  const backRef = useRef(null);
  const printRef = useRef(null);
  const pdfFrontRef = useRef(null);
  const pdfBackRef = useRef(null);

  useEffect(() => {
    if (isOpen && employeeId) {
      loadEmployeeData();
    }
  }, [isOpen, employeeId]);

  const loadEmployeeData = async () => {
    setLoading(true);
    try {
      const data = await adminPreviewIdCard(employeeId);
      setEmployee(data.employee);
      setPhotoScale(1);
      setHidePhoto(false);
      setLocalImage(null);
    } catch (error) {
      console.error("Failed to load employee ID card data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateNew = async () => {
    try {
      setLoading(true);
      await adminGenerateIdCardToken(employeeId);
      await loadEmployeeData();
    } catch (error) {
      console.error("Failed to generate new token", error);
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!window.confirm("Are you sure you want to revoke this ID card? It will no longer work for verification.")) return;
    try {
      setLoading(true);
      await adminRevokeIdCardToken(employeeId);
      await loadEmployeeData();
    } catch (error) {
      console.error("Failed to revoke token", error);
      setLoading(false);
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
  });

  const handleDownloadPdf = async () => {
    if (!pdfFrontRef.current || !pdfBackRef.current) return;

    try {
      // Lazy load html-to-image and jspdf dynamically on download to save initial bundle size
      const { toPng } = await import('html-to-image');
      const { default: jsPDF } = await import('jspdf');

      // Wait for fonts
      await document.fonts.ready;

      // Small delay for stable rendering
      await new Promise((resolve) => setTimeout(resolve, 500));

      const frontExportOptions = {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: "#ffffff",
        quality: 1,
      };

      const backExportOptions = {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: "#474972",
        quality: 1,
      };

      // Generate PNG images
      const frontImage = await toPng(
        pdfFrontRef.current,
        frontExportOptions
      );

      const backImage = await toPng(
        pdfBackRef.current,
        backExportOptions
      );

      // Create PDF
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [54, 86],
        compress: true,
      });

      // Add front page
      pdf.addImage(
        frontImage,
        "PNG",
        0,
        0,
        54,
        86
      );

      // Add back page
      pdf.addPage([54, 86], "portrait");

      pdf.addImage(
        backImage,
        "PNG",
        0,
        0,
        54,
        86
      );

      // Save PDF
      pdf.save(
        `ID_Card_${employee?.employeeId || "Employee"}.pdf`
      );

    } catch (error) {
      console.error("PDF Export Error:", error);
      if (error instanceof Error) {
        console.error("Error Message:", error.message);
        console.error("Error Stack:", error.stack);
      } else {
        try {
          console.error("Unknown Error Object Details:", JSON.stringify(error, null, 2));
        } catch (e) {
          console.error("Non-stringifiable Error:", error);
        }
      }
    }
  };

  if (!isOpen) return null;

  const verificationUrl = employee?.idCardToken
    ? `${window.location.origin}/verify/${employee.idCardToken}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">ID Card Preview</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 focus:outline-none">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#474972]"></div></div>
        ) : !employee ? (
          <div className="text-center py-10 text-gray-500">Failed to load data.</div>
        ) : (
          <div className="flex flex-col md:flex-row gap-8 justify-center">

            {/* Hidden Export Container */}
            <div
              style={{
                position: "fixed",
                inset: 0,
                opacity: 0,
                pointerEvents: "none",
                zIndex: -1,
              }}
            >
              <FrontCard
                ref={pdfFrontRef}
                employee={{ ...employee, photoScale, hidePhoto }}
                localImage={localImage}
                setLocalImage={setLocalImage}
              />
              <BackCard ref={pdfBackRef} employee={employee} verificationUrl={verificationUrl} />
            </div>

            {/* Cards Display Area */}
            <div className="flex flex-col items-center gap-6 bg-gray-50 p-6 rounded-lg border border-gray-200">
              {/* This ref wrapper is for printing both cards together seamlessly */}
              <div ref={printRef} className="flex flex-col gap-4 items-center">
                <style type="text/css" media="print">
                  {`@page { size: landscape; margin: 0; }`}
                </style>
                <div>
                  <p className="text-sm text-gray-500 mb-2 font-medium text-center print:hidden">Front Side</p>
                  <FrontCard
                    ref={frontRef}
                    employee={{ ...employee, photoScale, hidePhoto }}
                    localImage={localImage}
                    setLocalImage={setLocalImage}
                  />
                </div>
                <div className="print:break-before-page">
                  <p className="text-sm text-gray-500 mb-2 font-medium text-center print:hidden">Back Side</p>
                  <BackCard ref={backRef} employee={employee} verificationUrl={verificationUrl} />
                </div>
              </div>
            </div>

            {/* Actions & Settings */}
            <div className="flex flex-col justify-start gap-4 flex-1">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 mb-4">
                <h3 className="font-semibold text-blue-800 mb-2">Card Status</h3>
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-block w-3 h-3 rounded-full ${employee.idCardToken && employee.idCardStatus === 'active' ? 'bg-green-500' : employee.idCardStatus === 'revoked' ? 'bg-red-500' : 'bg-gray-400'}`}></span>
                  <span className="font-medium capitalize">{employee.idCardToken ? employee.idCardStatus : 'No Token'}</span>
                </div>
                {employee.idCardToken && (
                  <p className="text-xs text-action break-all bg-white p-2 rounded border border-accent/30">
                    Token: {employee.idCardToken}
                  </p>
                )}
              </div>

              {/* Photo Adjustments */}
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-4">
                <h3 className="font-semibold text-gray-800 mb-3 text-sm">Photo Settings</h3>
                <div className="mb-4">
                  <label className="block text-xs text-gray-600 mb-1">Adjust Photo Zoom</label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.1"
                    value={photoScale}
                    onChange={(e) => setPhotoScale(parseFloat(e.target.value))}
                    disabled={hidePhoto || !employee.image}
                    className="w-full accent-[#474972]"
                  />
                  <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                    <span>Out</span>
                    <span>{(photoScale * 100).toFixed(0)}%</span>
                    <span>In</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">Hide/Delete Photo</span>
                  <button
                    onClick={() => setHidePhoto(!hidePhoto)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${hidePhoto ? 'bg-red-500' : 'bg-gray-300'}`}
                  >
                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${hidePhoto ? 'translate-x-5' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>

              <button
                onClick={handlePrint}
                disabled={!employee.idCardToken || employee.idCardStatus !== 'active'}
                className="w-full py-2.5 px-4 bg-[#474972] hover:bg-[#4C4E81] text-white rounded shadow transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                Print Card
              </button>

              <button
                onClick={handleDownloadPdf}
                disabled={!employee.idCardToken || employee.idCardStatus !== 'active'}
                className="w-full py-2.5 px-4 bg-[#4C4E81] hover:bg-[#585C9C] text-white rounded shadow transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Download PDF
              </button>

              <div className="border-t border-gray-200 my-2"></div>

              {employee.idCardStatus === 'active' && employee.idCardToken ? (
                <button
                  onClick={handleRevoke}
                  className="w-full py-2.5 px-4 bg-white border border-red-300 text-red-600 hover:bg-red-50 rounded shadow-sm transition-colors font-medium"
                >
                  Revoke ID Card
                </button>
              ) : (
                <button
                  onClick={handleGenerateNew}
                  className="w-full py-2.5 px-4 bg-white border border-[#474972] text-[#474972] hover:bg-gray-50 rounded shadow-sm transition-colors font-medium"
                >
                  Generate New ID Card
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CardPreviewModal;
