// Keyboard and shortcut controller for OVERPRINT (A-Z, arrows, Tab, Backspace, Ctrl+Z undo, Enter, ?).

export function bindKeyboardControls(actions) {
  function onKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      if (event.key.toLowerCase() === 'z' && !actions.isModalOpen()) {
        event.preventDefault();
        actions.undoPress();
      }
      return;
    }
    if (event.altKey) return;

    if (actions.isModalOpen()) {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        actions.closeModal();
      }
      return;
    }

    if (event.key === '?') {
      event.preventDefault();
      actions.openRules();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      actions.clearDraft();
      return;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      actions.loadLiveWord();
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      actions.moveCursor(-1);
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      actions.moveCursor(1);
      return;
    }

    if (event.key === 'Backspace') {
      event.preventDefault();
      actions.backspace();
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      actions.submitWord();
      return;
    }

    if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      actions.typeLetter(event.key.toUpperCase());
    }
  }

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
