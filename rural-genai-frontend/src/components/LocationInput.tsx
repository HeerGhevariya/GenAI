import React from "react";
import { useTranslation } from "react-i18next";

interface LocationInputProps {
  location: string;
  onChange: (loc: string) => void;
}

const LocationInput: React.FC<LocationInputProps> = ({ location, onChange }) => {
  const { t } = useTranslation();
  return (
    <div className="px-4 pb-3 bg-white">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">📍</span>
        <input
          type="text"
          value={location}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("location.placeholder")}
          className="w-full bg-primary-50 border-[1.5px] border-primary-100
                     rounded-xl pl-9 pr-4 py-2.5 text-sm text-gray-700
                     placeholder:text-gray-400 input-focus"
        />
      </div>
      {!location.trim() && (
        <p className="text-xs text-gray-400 mt-1 pl-1">{t("location.hint")}</p>
      )}
    </div>
  );
};

export default LocationInput;
