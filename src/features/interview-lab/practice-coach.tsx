import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowRight, Check, RotateCcw, X } from "lucide-react"
import type { Checkpoint } from "./checkpoints"
import "./studio-learning.css"

interface Props {
  checkpoints: Checkpoint[]
  scrubTo: (index: number) => void
  onComplete: (correct: number, total: number) => void
  onClose: () => void
}

/** The trace stays on screen. Answers advance to the *actual* evidence frame. */
export function PracticeCoach({
  checkpoints,
  scrubTo,
  onComplete,
  onClose,
}: Props) {
  const [round, setRound] = useState(checkpoints)
  const [at, setAt] = useState(0)
  const [picks, setPicks] = useState<string[]>([])
  const [review, setReview] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const captured = useRef(false)
  const step = round[at]
  const picked = picks[at]
  const answered = picked !== undefined
  const total = round.length
  const correct = picks.filter((choice, i) => choice === round[i].answer).length
  const missed = round.filter((item, i) => picks[i] !== item.answer)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [at, round])
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [at, round, answered])
  useEffect(() => {
    if (answered) next.current?.focus({ preventScroll: true })
  }, [answered])

  function finishStep() {
    if (at + 1 === total && !review && !captured.current) {
      captured.current = true
      onComplete(correct, total)
    }
    const following = round[at + 1]
    if (following) scrubTo(following.before)
    setAt(at + 1)
  }

  return (
    <section
      className="lab-coach studio-coach"
      aria-label="Prediction practice"
      data-testid="practice-coach"
    >
      <div className="lab-coach-meta">
        <span className="lab-kicker">
          <span className="lab-dot" />
          {review ? "Review missed" : "Prediction drill"}
        </span>
        {step ? (
          <span className="lab-index">
            {at + 1} / {total}
          </span>
        ) : null}
        <div
          className="studio-practice-steps"
          aria-label={`${picks.length} of ${total} answered`}
        >
          {round.map((question, i) => (
            <span
              key={question.id}
              data-status={
                picks[i] === undefined
                  ? i === at
                    ? "current"
                    : "pending"
                  : picks[i] === question.answer
                    ? "correct"
                    : "missed"
              }
            />
          ))}
        </div>
        {step && (
          <span className="lab-phase">
            {answered ? "Evidence" : "Before decision"} · step{" "}
            {(answered ? step.after : step.before) + 1}
          </span>
        )}
        <button
          type="button"
          className="lab-close"
          onClick={onClose}
          aria-label="Exit practice"
        >
          <X size={16} /> <span>Exit</span>
        </button>
      </div>
      <div className="studio-coach-body" ref={body}>
        {step ? (
          <>
            <h2 tabIndex={-1} ref={heading}>
              {step.prompt}
            </h2>
            {!answered ? (
              <div
                className="lab-choices"
                role="group"
                aria-label="Choose a prediction"
              >
                {step.choices.map((choice, i) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => {
                      if (picks.length !== at) return
                      setPicks([...picks, choice])
                      scrubTo(step.after)
                    }}
                  >
                    <span className="lab-option-id">
                      {String.fromCharCode(65 + i)}
                    </span>
                    {choice}
                  </button>
                ))}
              </div>
            ) : (
              <div
                className="lab-feedback"
                data-correct={picked === step.answer}
              >
                <div role="status">
                  <div className="studio-feedback-label">
                    {picked === step.answer ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <RotateCcw size={15} aria-hidden="true" />
                    )}{" "}
                    Actual decision
                  </div>
                  <strong>
                    {picked === step.answer ? "Correct. " : "Not quite. "}{" "}
                    {step.answer}
                  </strong>
                  <p>{step.explanation}</p>
                </div>
                <button
                  ref={next}
                  className="lab-action"
                  type="button"
                  onClick={finishStep}
                >
                  {at + 1 === total ? "See results" : "Next prediction"}{" "}
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <h2 className="studio-score" tabIndex={-1} ref={heading}>
              {correct} of {total} correct
            </h2>
            <p className="lab-summary">
              {missed.length
                ? "Try the decisions you missed while the trace is fresh."
                : "You explained every decision in this run. Try another input to test the same pattern."}
            </p>
            <div className="lab-choices">
              {missed.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setReview(true)
                    setRound(missed)
                    setPicks([])
                    setAt(0)
                    scrubTo(missed[0].before)
                  }}
                >
                  <RotateCcw size={15} /> Review missed ({missed.length})
                </button>
              )}
              <button type="button" className="lab-action" onClick={onClose}>
                <Check size={16} /> Back to trace
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
