import { useEffect, useState } from "react";
import type { Token } from "./book";
import { isVerse, speak, spoken, stop } from "./speech";
import { Icon } from "./ui";

/** Reads the word or its sentence aloud. A second tap stops it. */
export function Listen({ token, sentence, children }: { token: Token; sentence: Token[]; children?: React.ReactNode }) {
  const [on, setOn] = useState<"word" | "sentence">();
  const [failed, setFailed] = useState(false);
  useEffect(() => stop, []);

  function play(which: "word" | "sentence") {
    if (on === which) {
      stop();
      return setOn(undefined);
    }
    setFailed(false);
    setOn(which);
    speak(spoken(which === "word" ? [token] : sentence), (bad) => {
      setOn(undefined);
      setFailed(bad);
    });
  }

  return (
    <>
      <div className="listen" role="group" aria-label="This word">
        <button aria-label="Listen to the word" aria-pressed={on === "word"} onClick={() => play("word")}><Icon name={on === "word" ? "stop" : "sound"} />Word</button>
        {sentence.length > 1 && !isVerse(sentence) && <button aria-label="Listen to the sentence" aria-pressed={on === "sentence"} onClick={() => play("sentence")}><Icon name={on === "sentence" ? "stop" : "sound"} />Sentence</button>}
        {children}
      </div>
      {failed && <p role="alert" className="error">This device has no Arabic voice that works now. Add Arabic in its text-to-speech settings, then open the app again.</p>}
    </>
  );
}
