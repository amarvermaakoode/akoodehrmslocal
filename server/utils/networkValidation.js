const IPV4_SEGMENT_COUNT = 4;
const IPV4_MAX_MASK = 32;

const parseCsvEnv = (...values) =>
  values
    .flatMap((value) => String(value || "").split(","))
    .map((entry) => entry.trim())
    .filter(Boolean);

export const normalizeClientIp = (rawIp) => {
  if (!rawIp) return "";

  let clientIp = String(rawIp).trim();

  // Remove IPv6 transition prefix if present
  clientIp = clientIp.replace(/^::ffff:/, "");

  // Handle multiple proxies: take the first one
  if (clientIp.includes(",")) {
    clientIp = clientIp.split(",")[0].trim();
  }

  return clientIp;
};

const isIpv4 = (ip) => {
  const parts = ip.split(".");
  if (parts.length !== IPV4_SEGMENT_COUNT) return false;

  return parts.every((part) => {
    if (!/^\d+$/.test(part)) return false;
    const value = Number(part);
    return value >= 0 && value <= 255;
  });
};

const ipv4ToLong = (ip) =>
  ip.split(".").reduce((total, part) => ((total << 8) >>> 0) + Number(part), 0) >>> 0;

const matchesCidr = (ip, cidr) => {
  const [rangeIp, maskStr] = cidr.split("/");
  const maskBits = Number(maskStr);

  if (!isIpv4(ip) || !isIpv4(rangeIp) || Number.isNaN(maskBits)) return false;
  if (maskBits < 0 || maskBits > IPV4_MAX_MASK) return false;

  const mask = maskBits === 0 ? 0 : (0xffffffff << (IPV4_MAX_MASK - maskBits)) >>> 0;
  return (ipv4ToLong(ip) & mask) === (ipv4ToLong(rangeIp) & mask);
};

const matchesRule = (ip, rule) => {
  if (!ip || !rule) return false;

  if (rule.includes("/")) {
    return matchesCidr(ip, rule);
  }

  const normalizedRule = normalizeClientIp(rule);

  // Explicit prefix matching for rules ending with a dot
  if (normalizedRule.endsWith(".")) {
    return ip.startsWith(normalizedRule);
  }

  return ip === normalizedRule;
};

const getAllowedOfficeNetworkRules = () =>
  parseCsvEnv(
    process.env.OFFICE_IP_ALLOWLIST,
    process.env.OFFICE_IPS,
    process.env.OFFICE_IP,
    process.env.OFFICE_NETWORKS,
    process.env.OFFICE_IP_RANGES
  );

export const evaluateOfficeNetwork = (rawIp, req = null) => {
  const clientIp = normalizeClientIp(rawIp);
  const officeRules = getAllowedOfficeNetworkRules();
  
  // Fallback safety: if no IP detected, it's NOT an office network
  if (!clientIp) {
    return {
      clientIp: "",
      isOfficeNetwork: false,
      locationType: "Outside",
      matchedRule: null,
      message: "Client IP not detected"
    };
  }

  // 1. Explicit Office IP Check (Priority)
  const matchedRule = officeRules.find((rule) => matchesRule(clientIp, rule)) || null;
  if (matchedRule) {
    return {
      clientIp,
      isOfficeNetwork: true,
      locationType: "Office",
      matchedRule,
      message: "Verified Office Network"
    };
  }

  // 2. Development/Localhost Check (Configurable)
  const isLocalDevelopment =
    process.env.NODE_ENV === "development" ||
    ["127.0.0.1", "::1", "localhost"].includes(clientIp);
  const allowLocalOffice = process.env.ALLOW_LOCALHOST_AS_OFFICE === "true";

  if (isLocalDevelopment && allowLocalOffice) {
    return {
      clientIp,
      isOfficeNetwork: true,
      locationType: "Office",
      matchedRule: "development",
      message: "Verified Office Network (Local Development Mode)"
    };
  }

  // 3. Not an Office Network
  return {
    clientIp,
    isOfficeNetwork: false,
    locationType: "Outside",
    matchedRule: null,
    message: "Office Network Not Detected"
  };
};

export const getRequestClientIp = (req) => {
  if (!req) return "";
  
  // Production-safe IP detection (handles proxies/CDN)
  const ip = 
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || 
    req.headers["x-real-ip"] || 
    req.headers["cf-connecting-ip"] || 
    req.socket?.remoteAddress || 
    req.ip || 
    "";

  return normalizeClientIp(ip);
};


