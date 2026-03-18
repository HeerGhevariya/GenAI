import React from "react";

const TypingIndicator: React.FC = () => {
  return (
    <div className="flex justify-start my-2">
      <div className="bg-white border border-gray-200 rounded-tl-sm rounded-tr-2xl rounded-bl-2xl rounded-br-2xl px-5 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 bg-primary-medium rounded-full animate-bounce-dot"
            style={{ animationDelay: "0s" }}
          />
          <span
            className="w-2.5 h-2.5 bg-primary-medium rounded-full animate-bounce-dot"
            style={{ animationDelay: "0.16s" }}
          />
          <span
            className="w-2.5 h-2.5 bg-primary-medium rounded-full animate-bounce-dot"
            style={{ animationDelay: "0.32s" }}
          />
        </div>
      </div>
    </div>
  );
};

export default TypingIndicator;
