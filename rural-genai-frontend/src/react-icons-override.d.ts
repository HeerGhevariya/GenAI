import * as React from "react";
import { IconBaseProps } from "react-icons/lib";

declare module "react-icons/lib" {
  export type IconType = (props: IconBaseProps) => React.ReactElement | null;
}
