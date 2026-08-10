// components/EmojiInput.jsx
import { useState, useRef, useEffect } from "react";
import EmojiPicker from "emoji-picker-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFaceSmile } from "@fortawesome/free-solid-svg-icons";
import "./EmojiInput.css";

function EmojiInput({ value, onChange, placeholder, className = "", rows = 4, toolbarActions = null }) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const textareaRef = useRef(null);
  const pickerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleEmojiClick = (emojiData) => {
    const emoji = emojiData.emoji;
    const textarea = textareaRef.current;
    
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = value.substring(0, start) + emoji + value.substring(end);
      
      onChange({ target: { name: textarea.name, value: newValue } });
      
      // Set cursor position after emoji
      setTimeout(() => {
        textarea.selectionStart = start + emoji.length;
        textarea.selectionEnd = start + emoji.length;
        textarea.focus();
      }, 10);
    }
  };

  return (
    <div className={`emoji-input-container ${toolbarActions ? "has-toolbar-actions" : ""}`}>
      <textarea
        ref={textareaRef}
        name={value.name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`emoji-textarea ${className}`}
        rows={rows}
      />
      
      <div className="emoji-input-toolbar">
        {toolbarActions}
        <button
          type="button"
          className="emoji-picker-btn"
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          title="Add emoji"
        >
          <FontAwesomeIcon icon={faFaceSmile} />
        </button>
      </div>

      {showEmojiPicker && (
        <div ref={pickerRef} className="emoji-picker-wrapper">
          <EmojiPicker
            onEmojiClick={handleEmojiClick}
            autoFocusSearch={false}
            theme="dark"
            searchPlaceholder="Search emoji..."
            width="100%"
            height="400px"
          />
        </div>
      )}
    </div>
  );
}

export default EmojiInput;
