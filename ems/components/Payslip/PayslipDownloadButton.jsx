import logger from '@/utils/logger';
import React from 'react';
import { Download } from 'lucide-react';

const PayslipDownloadButton = ({ fileName, elementId, className, children }) => {
    const handleDownload = async () => {
        const element = document.getElementById(elementId);
        if (!element) return;

        // Lazy-load html2pdf.js dynamically to keep initial bundle light
        const html2pdf = (await import('html2pdf.js')).default;

        const opt = {
            margin: [8, 8, 8, 8],
            filename: `${fileName}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2.5,
                useCORS: true,
                logging: false,
                onclone: (clonedDoc) => {
                    // Fix: html2canvas does not support modern color functions (oklch, oklab, lab, lch)
                    // We need to strip or replace these in the entire cloned document's styles

                    // 1. Sanitize all <style> tags
                    const styleTags = clonedDoc.getElementsByTagName('style');
                    for (let i = 0; i < styleTags.length; i++) {
                        try {
                            let css = styleTags[i].innerHTML;
                            if (/(oklch|oklab|lab|lch)/.test(css)) {
                                styleTags[i].innerHTML = css.replace(/(oklch|oklab|lab|lch)\s*\([^)]+(\([^)]+\)[^)]*)*\)/g, '#777');
                            }
                        } catch (e) {
                            logger.warn("PDF Style sanitization failed for a tag", e);
                        }
                    }

                    // 2. Neutralize all external link stylesheets that might contain modern colors
                    const links = clonedDoc.getElementsByTagName('link');
                    for (let i = 0; i < links.length; i++) {
                        if (links[i].rel === 'stylesheet') {
                            // Leave links as-is to preserve fonts and other base formatting
                        }
                    }

                    // 3. Deep check for inline styles and CSS variables on ALL elements
                    const elements = clonedDoc.getElementsByTagName('*');
                    for (let i = 0; i < elements.length; i++) {
                        const el = elements[i];
                        if (el.style) {
                            let cssText = el.style.cssText;
                            if (/(oklch|oklab|lab|lch)/.test(cssText)) {
                                el.style.cssText = cssText.replace(/(oklch|oklab|lab|lch)\s*\([^)]+(\([^)]+\)[^)]*)*\)/g, '#777');
                            }
                        }
                    }

                    // 4. Inject a specific fallback style block for PDF elements
                    const fallbackStyle = clonedDoc.createElement('style');
                    fallbackStyle.innerHTML = `
                        .pdf-rendering, .pdf-rendering * {
                            box-shadow: none !important;
                            text-shadow: none !important;
                            filter: none !important;
                            backdrop-filter: none !important;
                            --tw-shadow: 0 0 #0000 !important;
                        }
                        .pdf-rendering {
                            border: 1.5px solid #d1d5db !important;
                        }
                        .pdf-rendering .border-t {
                            border-top: 1.5px solid #d1d5db !important;
                        }
                        .pdf-rendering .border-b {
                            border-bottom: 1.5px solid #d1d5db !important;
                        }
                        .pdf-rendering .border-r {
                            border-right: 1.5px solid #d1d5db !important;
                        }
                        .pdf-rendering .border-l {
                            border-left: 1.5px solid #d1d5db !important;
                        }
                        .pdf-rendering .border {
                            border: 1.5px solid #d1d5db !important;
                        }
                        .pdf-rendering .bg-white { background-color: #ffffff !important; }
                        .pdf-rendering .text-white { color: #ffffff !important; }
                        .pdf-rendering .bg-\\[\\#474972\\] { background-color: #474972 !important; }
                        .pdf-rendering .bg-\\[\\#f1f5f9\\] { background-color: #f1f5f9 !important; }
                        .pdf-rendering .bg-\\[\\#f9fafb\\] { background-color: #f9fafb !important; }
                        .pdf-rendering .bg-\\[\\#474972\\] { background-color: #474972 !important; }
                        .pdf-rendering .text-\\[\\#474972\\] { color: #474972 !important; }
                        .pdf-rendering .text-white * { color: #ffffff !important; }
                        .pdf-rendering .text-\\[\\#c7d2fe\\] { color: #c7d2fe !important; }
                        .pdf-rendering .text-\\[\\#a5b4fc\\] { color: #a5b4fc !important; }
                        .pdf-rendering .text-\\[\\#e11d48\\] { color: #e11d48 !important; }
                        .pdf-rendering .text-rose-200 { color: #fecdd3 !important; }
                        .pdf-rendering .text-emerald-200 { color: #a7f3d0 !important; }
                    `;
                    clonedDoc.head.appendChild(fallbackStyle);

                    // 5. Force fixed width to prevent responsive shifts
                    const targetEl = clonedDoc.getElementById(elementId);
                    if (targetEl) {
                        targetEl.style.width = '800px';
                        targetEl.style.maxWidth = '800px';
                        targetEl.style.minWidth = '800px';
                    }
                }
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak: { mode: 'css' }
        };

        element.classList.add('pdf-rendering');

        html2pdf().from(element).set(opt).save().then(() => {
            element.classList.remove('pdf-rendering');
        });
    };

    return (
        <button
            onClick={handleDownload}
            className={className || "flex items-center gap-2 px-6 py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl font-bold shadow-lg shadow-[#c7d2fe] transition-all active:scale-95 group focus:ring-4 focus:ring-[#e0e7ff]"}
        >
            {children || (
                <>
                    <Download size={18} className="group-hover:-translate-y-0.5 transition-transform" />
                    Download PDF
                </>
            )}
        </button>
    );
};

export default PayslipDownloadButton;


