import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/shared/ui/select'

interface TokenPickerProps {
  value: string
  onValueChange: (value: string) => void
}

export function TokenPicker({ value, onValueChange }: TokenPickerProps) {
  return (
    <Select defaultValue={value} onValueChange={onValueChange}>
      <SelectTrigger className="h-8 w-fit gap-1 rounded-full border-0 bg-ds-fill-strong px-3 text-footnote font-semibold text-ds-text focus:ring-0 focus:ring-offset-0">
        <span>{value}</span>
      </SelectTrigger>
      <SelectContent>
        {Object.values(AVAILABLE_TOKENS).map((token, idx) => (
          <SelectItem value={token} key={idx}>
            {token}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
