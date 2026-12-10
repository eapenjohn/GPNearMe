/** The not-medical-advice and emergency line, shown with results and in the details panel. */
export default function SafetyNote() {
  return (
    <p className="safety" role="note">
      <strong>This is not medical advice.</strong> In an emergency call <a href="tel:999">999</a>. For urgent advice call <a href="tel:111">111</a> or use <a href="https://111.nhs.uk" target="_blank" rel="noreferrer">111 online</a>.
    </p>
  )
}
