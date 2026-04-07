import { useState } from "react";

const SUGGESTED_QUESTIONS = [
  "How long does standard shipping take?",
  "Can I get a refund after returning an item?",
  "What happens if my account is locked?",
  "How do subscription downgrades work?"
];

function formatConfidence(confidence) {
  return `${Math.round(confidence * 100)}%`;
}

export default function App() {
  const [messages, setMessages] = useState([
    {
      id: crypto.randomUUID(),
      role: "assistant",
      text:
        "Ask me a support question. I answer from indexed policy pages and show the source page IDs instead of guessing."
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(text) {
    const trimmed = text.trim();

    if (!trimmed || loading) {
      return;
    }

    const nextUserMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed
    };

    const nextMessages = [...messages, nextUserMessage];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: trimmed,
          conversation: nextMessages.map((message) => ({
            role: message.role,
            content: message.text
          }))
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Request failed.");
      }

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: data.answer,
          confidence: data.confidence,
          citations: data.citations || [],
          matches: data.matches || []
        }
      ]);
    } catch (requestError) {
      setError(requestError.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
  }

  return (
    <div className="app-shell">
      <section className="hero-card">
        <p className="eyebrow">Customer Support Chatbot</p>
        <h1>PageIndex support assistant powered by NVIDIA NIM</h1>
        <p className="hero-copy">
          This bot uses page-level lexical indexing instead of embeddings. It retrieves the
          most relevant support pages, then asks NVIDIA NIM to answer only from those verified
          pages with citations.
        </p>
        <div className="hero-grid">
          <div className="metric-card">
            <span className="metric-label">Grounding mode</span>
            <strong>PageIndex</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">Generation provider</span>
            <strong>NVIDIA NIM</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">Safety behavior</span>
            <strong>Refuse unsupported answers</strong>
          </div>
        </div>
      </section>

      <section className="chat-card">
        <div className="chat-header">
          <div>
            <p className="section-label">Support chat</p>
            <h2>Grounded responses with page citations</h2>
          </div>
          <div className="pill-row">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                className="pill"
                onClick={() => sendMessage(question)}
              >
                {question}
              </button>
            ))}
          </div>
        </div>

        <div className="messages">
          {messages.map((message) => (
            <article
              key={message.id}
              className={`message ${message.role === "user" ? "user-message" : "assistant-message"}`}
            >
              <div className="message-meta">
                <span>{message.role === "user" ? "Customer" : "Assistant"}</span>
                {message.confidence !== undefined && (
                  <span>Confidence: {formatConfidence(message.confidence)}</span>
                )}
              </div>
              <p>{message.text}</p>
              {message.citations?.length ? (
                <div className="citation-block">
                  <span className="citation-label">Sources</span>
                  <div className="citation-list">
                    {message.citations.map((citation) => (
                      <span key={citation} className="citation-chip">
                        {citation}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          ))}

          {loading ? (
            <article className="message assistant-message loading-state">
              <div className="message-meta">
                <span>Assistant</span>
                <span>Looking through indexed pages</span>
              </div>
              <p>Finding the best support pages and drafting a grounded answer.</p>
            </article>
          ) : null}
        </div>

        <form className="composer" onSubmit={handleSubmit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask a customer support question..."
            rows={4}
          />
          <div className="composer-footer">
            {error ? <p className="error-text">{error}</p> : <p className="helper-text">No embeddings. No vector store. Page-indexed grounding only.</p>}
            <button type="submit" disabled={loading}>
              {loading ? "Answering..." : "Send"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
