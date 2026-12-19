import { FormField } from "../../components/FormField.jsx";
import { SUFFIXES } from "../../utils/roles.js";

/** First, middle, last name and suffix. `value` is an object, `onChange(field, value)`. */
export const NameFields = ({
  idPrefix,
  value,
  onChange,
  errors = {},
  disabled = false,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <FormField
      id={`${idPrefix}-first`}
      label="First name (required)"
      error={errors.firstName}
    >
      {(props) => (
        <input
          {...props}
          type="text"
          autoComplete="given-name"
          maxLength={80}
          required
          disabled={disabled}
          value={value.firstName || ""}
          onChange={(event) => onChange("firstName", event.target.value)}
        />
      )}
    </FormField>
    <FormField id={`${idPrefix}-middle`} label="Middle name (optional)">
      {(props) => (
        <input
          {...props}
          type="text"
          autoComplete="additional-name"
          maxLength={80}
          disabled={disabled}
          value={value.middleName || ""}
          onChange={(event) => onChange("middleName", event.target.value)}
        />
      )}
    </FormField>
    <FormField
      id={`${idPrefix}-last`}
      label="Last name (required)"
      error={errors.lastName}
    >
      {(props) => (
        <input
          {...props}
          type="text"
          autoComplete="family-name"
          maxLength={80}
          required
          disabled={disabled}
          value={value.lastName || ""}
          onChange={(event) => onChange("lastName", event.target.value)}
        />
      )}
    </FormField>
    <FormField id={`${idPrefix}-suffix`} label="Suffix (optional)">
      {(props) => (
        <select
          {...props}
          autoComplete="honorific-suffix"
          disabled={disabled}
          value={value.suffix || ""}
          onChange={(event) => onChange("suffix", event.target.value)}
        >
          {SUFFIXES.map((suffix) => (
            <option key={suffix || "none"} value={suffix}>
              {suffix || "None"}
            </option>
          ))}
        </select>
      )}
    </FormField>
  </div>
);

export const nameErrors = (value) => {
  const errors = {};
  if (!value.firstName?.trim()) errors.firstName = "Enter your first name.";
  if (!value.lastName?.trim()) errors.lastName = "Enter your last name.";
  return errors;
};
