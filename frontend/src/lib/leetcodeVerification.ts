import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

export interface GenerateVerificationCodeResponse {
  code: string;
  username: string;
  instructions?: string;
}

export interface VerifyLeetCodeProfileResponse {
  success: boolean;
  message?: string;
  error?: string;
  alreadyVerified?: boolean;
}

export const generateLeetCodeVerificationCode = async (
  leetcodeUsername: string
): Promise<GenerateVerificationCodeResponse> => {
  const callable = httpsCallable<
    {leetcodeUsername: string},
    GenerateVerificationCodeResponse
  >(functions, "generateVerificationCode");
  const result = await callable({leetcodeUsername});
  return result.data;
};

export const verifyLeetCodeProfile = async (): Promise<VerifyLeetCodeProfileResponse> => {
  const callable = httpsCallable<void, VerifyLeetCodeProfileResponse>(
    functions,
    "verifyLeetCodeProfile"
  );
  const result = await callable();
  return result.data;
};
