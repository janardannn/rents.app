interface SearchButtonProps {
    loading?: boolean;
}

const SearchButton = ({ loading }: SearchButtonProps) => {
    return (
        <button className="pointer-events-auto cursor-pointer mt-4 bg-primary hover:bg-primary-dark text-white text-base font-medium rounded-2xl py-3 px-8 shadow-lg shadow-primary/25 transition-all hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 active:translate-y-0 active:shadow-md">
            {loading ? (
                <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Searching...
                </span>
            ) : (
                "Find Properties"
            )}
        </button>
    )
}

export default SearchButton;
