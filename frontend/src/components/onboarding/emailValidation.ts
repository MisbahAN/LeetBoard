const EMAIL_PREFIX_REGEX = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;

export const sanitizeEmailPrefix = (value: string): string => {
  if (!value) {
    return "";
  }

  const trimmed = value.trim();
  const atIndex = trimmed.indexOf("@");
  const withoutDomain = atIndex >= 0 ? trimmed.slice(0, atIndex) : trimmed;

  return withoutDomain;
};

export const validateEmailPrefix = (prefix: string): string | null => {
  if (!prefix) {
    return "Please enter your email username";
  }

  if (prefix.length > 64) {
    return "Email username must be 64 characters or fewer";
  }

  if (!EMAIL_PREFIX_REGEX.test(prefix)) {
    return "Email username contains invalid characters";
  }

  if (prefix.startsWith(".") || prefix.endsWith(".")) {
    return "Email username cannot start or end with a dot";
  }

  if (prefix.includes("..")) {
    return "Email username cannot contain consecutive dots";
  }

  return null;
};

export const isSupportedUniversityDomain = (domain: string, supportedDomains: string[]): boolean => {
  if (!domain) {
    return false;
  }

  return supportedDomains.some(
    (supportedDomain) => supportedDomain.toLowerCase() === domain.toLowerCase(),
  );
};
