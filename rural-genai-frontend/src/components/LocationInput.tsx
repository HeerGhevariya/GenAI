import React from "react";

interface LocationInputProps {
  location: string;
  onChange: (loc: string) => void;
}

const LocationInput: React.FC<LocationInputProps> = ({ location, onChange }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    onChange(e.target.value);
  };

  return (
    <div>
      <input
        type="text"
        value={location}
        onChange={handleChange}
        placeholder="📍 अपना जिला / Your district (e.g. Valsad)"
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary-light focus:border-transparent bg-white"
        style={{ fontSize: "16px" }}
      />
      {location.trim() === "" && (
        <p className="text-xs text-gray-400 mt-1 ml-1">
          मौसम की जानकारी के लिए / For weather-based advice
        </p>
      )}
    </div>
  );
};

export default LocationInput;
