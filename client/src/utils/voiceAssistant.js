class VoiceAssistant {
  constructor() {
    this.supported =
      typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.enabled = true;
    this.rate = 1.02;
    this.englishVoice = null;
    this.lastSpokenAt = 0;
    this.lastMessageAt = new Map();
    this.currentPriority = 0;
    this.minGapMs = 1900;
    this.sameMessageCooldownMs = 6000;
    this.lastEncouragementRep = 0;

    if (this.supported) {
      this.loadVoice();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', () => {
          this.loadVoice();
        });
      }
    }
  }

  loadVoice() {
    if (!this.supported) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return;

    this.englishVoice =
      voices.find((v) => v.lang === 'en-US' && /google|natural|samantha|aria|david/i.test(v.name)) ||
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang.startsWith('en-')) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.stop();
    }
  }

  setRate(rate) {
    const num = Number(rate);
    if (Number.isFinite(num)) {
      this.rate = Math.min(1.5, Math.max(0.75, num));
    }
  }

  resetSession() {
    this.lastMessageAt.clear();
    this.lastSpokenAt = 0;
    this.lastEncouragementRep = 0;
    this.stop();
  }

  speak(text, options = {}) {
    if (!this.supported || !this.enabled || !text) return false;

    const { priority = 1, key = text, force = false } = options;
    const now = Date.now();
    const synth = window.speechSynthesis;

    const lastSame = this.lastMessageAt.get(key) || 0;
    if (!force) {
      if (now - lastSame < this.sameMessageCooldownMs) return false;
      if (now - this.lastSpokenAt < this.minGapMs && priority <= this.currentPriority) {
        return false;
      }
    }

    if (synth.speaking) {
      if (!force && priority <= this.currentPriority) {
        return false;
      }
      synth.cancel();
    }

    if (!this.englishVoice) {
      this.loadVoice();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = this.rate;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    if (this.englishVoice) {
      utterance.voice = this.englishVoice;
    }

    this.currentPriority = priority;
    this.lastSpokenAt = now;
    this.lastMessageAt.set(key, now);

    utterance.onend = () => {
      this.currentPriority = 0;
    };
    utterance.onerror = () => {
      this.currentPriority = 0;
    };

    try {
      synth.speak(utterance);
      return true;
    } catch {
      this.currentPriority = 0;
      return false;
    }
  }

  announceMilestone(totalReps, formScore) {
    if (totalReps > 0 && totalReps % 5 === 0 && totalReps !== this.lastEncouragementRep) {
      this.lastEncouragementRep = totalReps;
      const msg =
        totalReps % 10 === 0
          ? `Great work! You have completed ${totalReps} repetitions. Form score is ${formScore} out of 100.`
          : `Nice pace! ${totalReps} repetitions completed. Keep your form sharp.`;
      return this.speak(msg, {
        priority: 3,
        key: `milestone-${totalReps}`,
        force: true,
      });
    }
    return false;
  }

  announceCompletion(exerciseName, totalReps, formScore) {
    const msg =
      totalReps > 0
        ? `Workout complete! You finished ${totalReps} ${exerciseName} with a form score of ${formScore} out of 100.`
        : `Workout complete. Saving your ${exerciseName} session.`;
    return this.speak(msg, {
      priority: 4,
      key: 'session-complete',
      force: true,
    });
  }

  stop() {
    if (!this.supported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
    this.currentPriority = 0;
  }
}

export const voiceAssistant = new VoiceAssistant();
export default VoiceAssistant;
