interface TerminalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    ref?: React.Ref<HTMLButtonElement>;
    variant?: 'primary' | 'secondary' | 'danger';
}

const variantClass: Record<NonNullable<TerminalButtonProps['variant']>, string> = {
    primary: 'btn-terminal',
    secondary: 'btn-terminal-secondary',
    danger: 'btn-terminal-danger',
};

export function TerminalButton({
    ref = null,
    variant = 'primary',
    className = '',
    ...props
}: TerminalButtonProps) {
    return <button ref={ref} className={`${variantClass[variant]} ${className}`} {...props} />;
}
