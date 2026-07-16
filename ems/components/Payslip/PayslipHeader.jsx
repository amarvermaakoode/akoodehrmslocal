import { useState, useEffect } from 'react';

const PayslipHeader = ({
    period,
    companyName = "Akoode Technologies Private Limited",
    companyAddress = "Corp Ofc - UN 616, Tower B4 - Spaze iTech Park, Sohna Road, Sector 49, Gurugram, HR 122018, India",
    isStipend = false
}) => {
    // Start with the SVG URL for immediate view rendering.
    // On mount, rasterise the SVG → PNG data-URL so html2canvas can embed it in the PDF.
    const [logoSrc, setLogoSrc] = useState('/akoodelogo.svg');

    useEffect(() => {
        fetch('/akoodelogo.svg')
            .then(r => r.text())
            .then(svgText => {
                const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const img = new window.Image();
                img.onload = () => {
                    const W = img.naturalWidth || 240;
                    const H = img.naturalHeight || 72;
                    const canvas = document.createElement('canvas');
                    canvas.width = W * 2; // 2× for sharpness
                    canvas.height = H * 2;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    URL.revokeObjectURL(url);
                    setLogoSrc(canvas.toDataURL('image/png'));
                };
                img.src = url;
            })
            .catch(() => { /* keep the SVG URL as fallback */ });
    }, []);

    return (
        <div className="mb-0">
            <div className="flex justify-between items-center bg-[#474972] text-white px-6 py-3" style={{ backgroundColor: '#474972', color: '#ffffff' }}>
                <div>
                    <p className="text-[14px] font-bold tracking-wide uppercase" style={{ color: '#ffffff' }}>{companyName}</p>
                    <p className="text-[10px] text-[#c7d2fe] mt-0.5" style={{ color: '#c7d2fe' }}>{companyAddress}</p>
                </div>
                <div className="flex-shrink-0 flex items-center justify-end">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={logoSrc}
                        alt="Akoode Technologies"
                        style={{ objectFit: 'contain', height: '36px', width: 'auto' }}
                    />
                </div>
            </div>

            <div className="flex justify-between items-center bg-[#f1f5f9] px-6 py-2" style={{ backgroundColor: '#f1f5f9' }}>
                <p className="text-[12px] font-bold text-[#474972] uppercase tracking-widest" style={{ color: '#474972' }}>
                    {isStipend ? "Stipend Slip" : "Salary Slip"} - {period.monthName} {period.year}
                </p>
                <p className="text-[10px] text-[#475569]" style={{ color: '#475569' }}>
                    Pay Period: {period.monthName} 1 - {period.monthName} {new Date(period.year, period.month, 0).getDate()}, {period.year}
                </p>
            </div>
        </div>
    );
};

export default PayslipHeader;
