"use client";

import { useCallback } from "react";
import { useCurrency } from "@/context/CurrencyContext";

/** Formats a EUR base price in the visitor's currency, rounded to whole units ("€449", "£377"). */
export function useFormatPrice() {
    const { sign, convertFromBase } = useCurrency();
    return useCallback(
        (eur: number) => `${sign}${Math.round(convertFromBase(eur)).toLocaleString("en-US")}`,
        [sign, convertFromBase]
    );
}
