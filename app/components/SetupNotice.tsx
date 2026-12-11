type SetupNoticeProps = {
  title: string;
  message: string;
};

export default function SetupNotice({ title, message }: SetupNoticeProps) {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem 1rem",
        background: "var(--color-bg, #f5f8fc)",
        color: "var(--color-heading, #102a43)",
        fontFamily: "var(--font-body), system-ui, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 520,
          padding: "1.75rem",
          borderRadius: 18,
          border: "1px solid var(--color-border, #dbe6f1)",
          background: "var(--color-surface, #fff)",
          boxShadow: "0 4px 14px rgba(16, 42, 67, 0.07)",
        }}
      >
        <p
          style={{
            margin: "0 0 0.5rem",
            fontSize: "0.8rem",
            fontWeight: 650,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: "var(--color-primary, #2563eb)",
          }}
        >
          Project Lighthouse
        </p>
        <h1
          style={{
            margin: "0 0 0.75rem",
            fontFamily: "var(--font-display), Georgia, serif",
            fontSize: "1.6rem",
            letterSpacing: "-0.03em",
          }}
        >
          {title}
        </h1>
        <p
          style={{
            margin: 0,
            lineHeight: 1.55,
            color: "var(--color-text, #3f5368)",
          }}
        >
          {message}
        </p>
      </div>
    </main>
  );
}
