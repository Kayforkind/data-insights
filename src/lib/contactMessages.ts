import { randomUUID } from "node:crypto";
import { readDoc, updateDoc } from "./storage";
import { normalizeEmail, normalizeName } from "./subscribers";

const DOC = "contact-messages.json";
const MAX_MESSAGES = 500;

export const CONTACT_TOPICS = [
  "General inquiry",
  "Partnership or sponsorship",
  "Product launch question",
  "Publisher correction or removal",
  "Feedback or bug report",
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  topic: ContactTopic;
  message: string;
  createdAt: number;
}

interface ContactStore {
  messages: ContactMessage[];
}

export async function readContactMessages(): Promise<ContactMessage[]> {
  const doc = await readDoc<ContactStore>(DOC);
  return [...(doc?.messages ?? [])].sort((a, b) => b.createdAt - a.createdAt);
}

export async function addContactMessage(input: {
  name: unknown;
  email: unknown;
  topic: unknown;
  message: unknown;
}): Promise<{ ok: true; message: ContactMessage } | { ok: false; error: string }> {
  const name = normalizeName(input.name);
  if (!name) return { ok: false, error: "Please enter your name (2–80 characters)." };

  const email = normalizeEmail(typeof input.email === "string" ? input.email : undefined);
  if (!email) return { ok: false, error: "Please enter a valid email address." };

  const topic =
    CONTACT_TOPICS.find((t) => t === input.topic) ?? "General inquiry";

  const rawMsg =
    typeof input.message === "string"
      ? input.message.replace(/[\u0000-\u0008\u000B-\u001F<>]/g, " ").trim().slice(0, 2000)
      : "";
  if (rawMsg.length < 10) {
    return { ok: false, error: "Please write a brief message (at least 10 characters)." };
  }

  const record: ContactMessage = {
    id: randomUUID(),
    name,
    email,
    topic,
    message: rawMsg,
    createdAt: Date.now(),
  };

  await updateDoc<ContactStore>(DOC, { messages: [] }, (store) => {
    store.messages ??= [];
    store.messages.unshift(record);
    if (store.messages.length > MAX_MESSAGES) {
      store.messages = store.messages.slice(0, MAX_MESSAGES);
    }
    return store;
  });

  return { ok: true, message: record };
}
