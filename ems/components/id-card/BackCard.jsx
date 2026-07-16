import React, { useEffect, useState } from "react";

const BackCard = React.forwardRef(
  ({ employee, verificationUrl }, ref) => {
    const [qrCodeDataUrl, setQrCodeDataUrl] = useState("");

    useEffect(() => {
      if (!verificationUrl) return;
      let cancelled = false;
      import("qrcode").then(({ default: QRCode }) => {
        if (cancelled) return;
        QRCode.toDataURL(verificationUrl, {
          width: 220,
          margin: 1,
          color: { dark: "#000000", light: "#ffffff" },
        })
          .then((url) => { if (!cancelled) setQrCodeDataUrl(url); })
          .catch((err) => console.error("QR Generate Error:", err));
      });
      return () => { cancelled = true; };
    }, [verificationUrl]);

    if (!employee) return null;

    return (
      <div
        ref={ref}
        className="relative overflow-hidden"
        style={{
          width: "340px",
          height: "540px",
          borderRadius: "28px",
          backgroundColor: "#474972",
          background: "#474972",
          fontFamily: "'Inter', sans-serif",
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
        }}
      >
        {/* Curved Overlay Shape */}
        <div
          style={{
            position: "absolute",
            right: "-120px",
            top: "-40px",
            width: "320px",
            height: "620px",
            background: "rgba(0,0,0,0.16)",
            borderRadius: "50%",
          }}
        />

        {/* Card Hole */}
        <div
          style={{
            position: "absolute",
            top: "18px",
            left: "50%",
            transform: "translateX(-50%)",
            width: "100px",
            height: "22px",
            borderRadius: "20px",
            background: "#ffffff",
            boxShadow: "inset 0 2px 6px rgba(0,0,0,0.25)",
            zIndex: 10,
          }}
        />


        {/* Main Content */}
        <div
          className="relative z-10 flex flex-col items-center"
          style={{
            paddingTop: "70px",
            height: "540px",
          }}
        >
          {/* Company Logo */}
          <div
            style={{
              marginBottom: "20px",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <img
              src="/fav-logo1.png"
              alt="Company Logo"
              style={{
                height: "53px",
                width: "auto",
                objectFit: "contain",
              }}
            />
          </div>

          {/* Heading */}
          <div
            style={{
              textAlign: "center",
              color: "white",
              lineHeight: 1.5,
            }}
          >
            <p
              style={{
                fontSize: "12px",
                fontWeight: 400,
                marginBottom: "2px",
              }}
            >
              In case of any emergency
            </p>

            <p
              style={{
                fontSize: "12px",
                fontWeight: 400,
              }}
            >
              please scan to
            </p>

            <p
              style={{
                fontSize: "12px",
                fontWeight: 400,
              }}
            >
              fetch contact details.
            </p>
          </div>

          {/* Divider Line */}
          <div
            style={{
              width: "58px",
              height: "2px",
              background: "#646CAB",
              marginTop: "28px",
              marginBottom: "34px",
              borderRadius: "10px",
            }}
          />

          {/* QR Code Container */}
          <div
            style={{
              background: "#ffffff",
              padding: "14px",
              borderRadius: "14px",
              boxShadow: "0 6px 18px rgba(0,0,0,0.12)",
            }}
          >
            {!verificationUrl ? (
              <div
                style={{
                  width: "150px",
                  height: "150px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ef4444",
                  fontSize: "12px",
                  fontWeight: "bold"
                }}
              >
                No Token Found
              </div>
            ) : qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt="Verification QR"
                style={{
                  width: "150px",
                  height: "150px",
                  objectFit: "contain",
                }}
              />
            ) : (
              <div
                style={{
                  width: "150px",
                  height: "150px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#666",
                  fontSize: "12px",
                }}
              >
                Generating QR...
              </div>
            )}
          </div>


        </div>

        {/* Website URL */}
        <div
          style={{
            position: "absolute",
            bottom: "28px",
            left: 0,
            width: "340px",
            textAlign: "center",
            color: "rgba(255,255,255,0.85)",
            fontSize: "12px",
            fontWeight: 400,
            letterSpacing: "0.5px",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          www.akoode.com
        </div>

        {/* Bottom Light Purple Strip */}
        <div
          style={{
            position: "absolute",
            bottom: "18px",
            left: 0,
            width: "340px",
            height: "10px",
            background: "#646CAB",
          }}
        />

        {/* Bottom Dark Strip */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: "340px",
            height: "18px",
            background: "#3F4166",
          }}
        />
      </div>
    );
  }
);

export default BackCard;