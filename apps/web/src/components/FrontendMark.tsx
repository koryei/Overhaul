import type { SVGProps } from "react";

export const FRONTEND_MARK_PATH =
  "M29 6v11a11 11 0 0 0 0 22v11a22 22 0 0 1 0-44zM35 14v11a11 11 0 0 1 0 22v11a22 22 0 0 0 0-44z";

/** This interface's own mark, the same drawing as logo/mark.svg. */
export function FrontendMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d={FRONTEND_MARK_PATH} />
    </svg>
  );
}
