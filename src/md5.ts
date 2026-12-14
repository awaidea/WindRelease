// MD5 封装（js-md5）：仅用于 Gravatar 邮箱散列
import { md5 } from 'js-md5';

export function md5Hex(input: string): string {
  return md5(input);
}
