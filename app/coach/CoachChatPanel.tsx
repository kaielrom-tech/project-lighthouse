"use client";

import { FormEvent, useEffect, useState } from "react";
import Markdown from "../Markdown";
import styles from "./coach.module.css";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  followUps?: string[];
};

type CoachChatPanelProps = {
  localDate: string;
  seedMessage: string | null;
  onSeedConsumed: () => void;
};

export default function CoachChatPanel({
  localDate,
  seedMessage,
  onSeedConsumed,
}: CoachChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!seedMessage || busy) return;
    const seed = seedMessage;
    onSeedConsumed();
    void sendMessage(seed);
  }, [seedMessage]); // eslint-disable-line react-hooks/exhaustive-deps -- intentional seed trigger

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    const userMessage: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setBusy(true);
    setError(null);

    try {
      const history = [...messages, userMessage]
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await fetch("/api/coach/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          date: localDate,
          history: history.slice(0, -1),
        }),
      });
      const payload = (await response.json()) as {
        reply?: string;
        followUps?: string[];
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Coach could not respond.");
        setBusy(false);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: payload.reply ?? "",
          followUps: payload.followUps,
        },
      ]);
      setBusy(false);
    } catch {
      setError("Coach could not respond.");
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Coach</h2>
      <p className={styles.muted}>
        Planning, prioritization, and decision support — not academic tutoring.
        Your Coach uses your tasks, goals, and routines to give realistic advice.
      </p>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.chatLog}>
        {messages.length === 0 ? (
          <p className={styles.muted}>
            Ask about your afternoon plan, what to tackle first, or how to break
            down a big project.
          </p>
        ) : null}
        {messages.map((message) => (
          <div
            key={message.id}
            className={
              message.role === "user" ? styles.chatUser : styles.chatAssistant
            }
          >
            {message.role === "assistant" ? (
              <Markdown content={message.content} />
            ) : (
              <p>{message.content}</p>
            )}
            {message.followUps && message.followUps.length > 0 ? (
              <div className={styles.exampleRow}>
                {message.followUps.map((followUp) => (
                  <button
                    key={followUp}
                    type="button"
                    className={styles.exampleChip}
                    onClick={() => void sendMessage(followUp)}
                  >
                    {followUp}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {busy ? <p className={styles.muted}>Coach is thinking…</p> : null}
      </div>

      <form className={styles.inlineForm} onSubmit={onSubmit}>
        <input
          className={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="What do you need help figuring out?"
          disabled={busy}
          maxLength={4000}
        />
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={busy || !input.trim()}
        >
          Send
        </button>
      </form>
    </section>
  );
}
