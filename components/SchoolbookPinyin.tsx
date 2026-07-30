type Props = {
  value: string;
  className?: string;
};

export function SchoolbookPinyin({ value, className = "" }: Props) {
  return (
    <span
      className={`schoolbook-pinyin ${className}`.trim()}
      aria-label={value}
    >
      {value.normalize("NFC")}
    </span>
  );
}
