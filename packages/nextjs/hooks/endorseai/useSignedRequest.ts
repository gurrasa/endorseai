import { useAccount, useSignMessage } from "wagmi";
import { type AuthAction, buildAuthMessage, nowInSeconds } from "~~/utils/endorseai";
import { notification } from "~~/utils/scaffold-eth";

export const useSignedRequest = () => {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const sign = async (action: AuthAction) => {
    if (!address) throw new Error("Connect your wallet first");
    const timestamp = nowInSeconds();
    const signature = await signMessageAsync({ message: buildAuthMessage(action, address, timestamp) });
    return { address, timestamp: String(timestamp), signature };
  };

  const postJson = async <T>(url: string, action: AuthAction, body: Record<string, unknown> = {}) => {
    const auth = await sign(action);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...auth, ...body }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Request failed");
    return data as T;
  };

  const postForm = async <T>(url: string, action: AuthAction, form: FormData) => {
    const auth = await sign(action);
    Object.entries(auth).forEach(([key, value]) => form.set(key, value));
    const response = await fetch(url, { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Request failed");
    return data as T;
  };

  return { postJson, postForm };
};

export const notifyError = (error: unknown) =>
  notification.error(error instanceof Error ? error.message.split("\n")[0] : "Something went wrong");
