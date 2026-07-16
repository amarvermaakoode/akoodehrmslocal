
import React, { useState, useRef } from "react";
import { SERVER_BASE_URL } from "../../config/apiConfig";

const FrontCard = React.forwardRef(({ employee, localImage, setLocalImage }, ref) => {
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
  const fileInputRef = useRef(null);

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (file) {
      setLocalImage(URL.createObjectURL(file));
    }
  };

  if (!employee) return null;

  // NAME LOGIC
  const nameParts = employee.name?.trim().split(" ") || [];

  const surname =
    nameParts.length > 1
      ? nameParts[nameParts.length - 1]
      : "";

  const firstName =
    nameParts.length > 1
      ? nameParts.slice(0, -1).join(" ")
      : employee.name;

  return (
    <>
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Alata&display=swap');
        `}
      </style>

      <div
        ref={ref}
        className="relative overflow-hidden bg-white shadow-xl"
        style={{
          width: "340px",
          height: "540px",
          borderRadius: "30px",
          fontFamily: "'Inter', sans-serif",
          backgroundColor: "#ffffff",
        }}
      >
        {/* TOP PURPLE SECTION */}
        <div
          className="relative"
          style={{
            height: "325px",
            background: "#474972",
          }}
        >
          {/* CARD HOLE */}
          <div
            className="absolute bg-white"
            style={{
              width: "92px",
              height: "18px",
              borderRadius: "999px",
              top: "18px",
              left: "50%",
              transform: "translateX(-50%)",
              boxShadow: "inset 0 2px 5px rgba(0,0,0,0.22)",
            }}
          />

          {/* VERTICAL SURNAME */}
          <div
            className="absolute text-white"
            style={{
              right: "16px",
              top: "42px",
              writingMode: "vertical-rl",
              textOrientation: "mixed",
              fontSize: "12px",
              fontWeight: 400,
              fontFamily: "'Alata', sans-serif",
              letterSpacing: "0.5px",
              lineHeight: 1,
              textTransform: "uppercase",
            }}
          >
            {surname}
          </div>

          {/* IMAGE SECTION */}
          <div
            className="absolute"
            style={{
              left: "50%",
              top: "57%",
              transform: "translate(-50%, -50%)",
              WebkitTransform: "translate(-50%, -50%)",
            }}
          >
            {/*
              Safari fix: the outer ring is purely decorative (white circle border).
              The inner clip circle uses -webkit-mask-image instead of overflow+border-radius
              because Safari breaks overflow:hidden clipping when a child has transform:scale.
            */}
            <div
              onClick={handleImageClick}
              className="relative cursor-pointer group"
              style={{
                width: "190px",
                height: "190px",
                borderRadius: "50%",
                backgroundColor: "#ffffff",
                flexShrink: 0,
              }}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
              />

              {/* HOVER OVERLAY */}
              <div
                className="absolute opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center z-10"
                style={{
                  top: "6px",
                  left: "6px",
                  width: "178px",
                  height: "178px",
                  background: "rgba(0,0,0,0.35)",
                  borderRadius: "50%",
                  WebkitBorderRadius: "50%",
                }}
              >
                <span
                  style={{
                    color: "#fff",
                    fontSize: "12px",
                    fontWeight: 500,
                  }}
                >
                  Edit Photo
                </span>
              </div>

              {(localImage || employee.image) && !employee.hidePhoto ? (
                /*
                  Safari fix: wrap the <img> in a clipping div that uses both
                  overflow:hidden AND -webkit-mask-image (radial gradient circle).
                  This forces Safari to composite the clip correctly even when
                  transform:scale is applied to the inner image.
                */
                <div
                  style={{
                    position: "absolute",
                    top: "6px",
                    left: "6px",
                    width: "178px",
                    height: "178px",
                    borderRadius: "50%",
                    WebkitBorderRadius: "50%",
                    overflow: "hidden",
                    WebkitMaskImage: "radial-gradient(circle, white 100%, transparent 100%)",
                    maskImage: "radial-gradient(circle, white 100%, transparent 100%)",
                    WebkitTransform: "translateZ(0)",
                    transform: "translateZ(0)",
                    isolation: "isolate",
                  }}
                >
                  <img
                    src={localImage || getImageUrl(employee.image)}
                    alt={employee.name}
                    crossOrigin={localImage ? undefined : "anonymous"}
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      objectPosition: "center",
                      WebkitTransform: `translate(-50%, -50%) scale(${employee.photoScale || 1})`,
                      transform: `translate(-50%, -50%) scale(${employee.photoScale || 1})`,
                      transition: "transform 0.1s ease-out, -webkit-transform 0.1s ease-out",
                      display: "block",
                      flexShrink: 0,
                    }}
                  />
                </div>
              ) : (
                <div
                  className="absolute bg-gray-200 flex items-center justify-center"
                  style={{
                    top: "6px",
                    left: "6px",
                    width: "178px",
                    height: "178px",
                    borderRadius: "50%",
                    WebkitBorderRadius: "50%",
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="#6B7280"
                    style={{
                      width: "60%",
                      height: "60%",
                    }}
                  >
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* WHITE SECTION */}
        <div
          className="bg-white flex flex-col justify-between"
          style={{
            height: "200px",
            padding: "28px 42px 22px 42px",
          }}
        >
          {/* NAME + DIVIDER + DEPARTMENT */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              width: "100%",
              fontFamily: "'Alata', sans-serif",
            }}
          >
            {/* NAME */}
            <div
              style={{
                fontSize: "16px",
                fontWeight: 400,
                color: "#474972",

                lineHeight: "14px",

                whiteSpace: "nowrap",

                margin: 0,
                padding: 0,

                flexShrink: 0,

                display: "block",

                textTransform: "uppercase",

                /**
                 * Removes visual bottom gap
                 */
                transform: "translateY(1px)",
              }}
            >
              {firstName?.toUpperCase()}
            </div>

            {/* DIVIDER */}
            <div
              style={{
                width: "1px",
                height: "7.5px",
                background: "#474972",
                marginLeft: "8px",
                marginRight: "8px",
                alignSelf: "flex-end",
                transform: "translateY(0.5px)",

                flexShrink: 0,
              }}
            />

            {/* DEPARTMENT */}
            <div
              style={{
                fontSize: "10px",
                fontWeight: 100,
                color: "#474972",

                lineHeight: "9px",

                letterSpacing: "0.2px",

                whiteSpace: "nowrap",

                textTransform: "uppercase",

                margin: 0,
                padding: 0,

                flexGrow: 1,

                display: "block",

                /**
                 * Bottom optical alignment
                 */
                transform: "translateY(1px)",
              }}
            >
              {employee.department}
            </div>
          </div>

          {/* COMPANY LOGO */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              marginTop: "28px",
            }}
          >
            <img
              src="/akoodelogo-dark.png"
              alt="Akoode Logo"
              style={{
                height: "44px",
                width: "auto",
                objectFit: "contain",
              }}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          </div>
        </div>

        {/* BOTTOM PURPLE STRIP */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: "100%",
            height: "14px",
            background: "#474972",
          }}
        />
      </div>
    </>
  );
});

export default FrontCard;