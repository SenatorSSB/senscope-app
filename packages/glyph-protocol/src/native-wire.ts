/** Native schema-5 discriminator shared by PackageBody and guarded READ. */
export function isAbi3NativeBody(bytes: ArrayLike<number>): boolean {
  return bytes.length >= 104 && [71, 78, 80, 53, 3, 0, 3, 0].every((value, i) => bytes[i] === value);
}
export function hasManagedNativeWireExtent(bytes: ArrayLike<number>): boolean {
  return bytes.length <= 3336 && isAbi3NativeBody(bytes);
}
