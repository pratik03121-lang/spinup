import type { Faq } from "@/lib/types";

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="faq-list">
      {faqs.map((faq, index) => (
        <details className="faq-item" key={faq.question}>
          <summary>
            <span className="faq-item__index">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="faq-item__question">{faq.question}</span>
            <span className="faq-item__icon" aria-hidden="true" />
          </summary>
          <div className="faq-item__answer">
            <p>{faq.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
