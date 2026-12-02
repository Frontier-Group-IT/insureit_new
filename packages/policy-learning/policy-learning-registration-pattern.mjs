/**
 * Shared PRIVATE-CAR registration format evidence.
 * This validates syntax only. It cannot prove document ownership, active RC,
 * registration date, VIN or canonical booking eligibility.
 */
export function assessPrivateCarPlateFormat(input) {
  if(typeof input!=="string" || input.length>24 || !/^[a-z0-9\s-]+$/i.test(input)) {
    return {status:"review",reason:"invalid_registration_evidence"};
  }
  const normalized=input.toUpperCase().replace(/[\s-]/g,"");
  if(/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(normalized))
    return {status:"format_recognized",format:"standard_state_rto",bookingAuthority:false};
  // Strictly follows the Delhi-specific class-C exception already independently
  // accepted by INSUREIT's Tata AIG canonical website validator.
  if(/^DL[1-9]C[A-Z]{1,3}\d{3,4}$/.test(normalized))
    return {status:"format_recognized",format:"delhi_private_car_single_digit_rto",bookingAuthority:false};
  // BH plates require an independently validated year/date, handled by
  // insurer-specific signature/registration checks; never infer the date here.
  if(/^\d{2}BH(?!0000)\d{4}[A-HJ-NP-Z]{1,2}$/.test(normalized))
    return {status:"review",reason:"bharat_series_requires_registration_date_evidence",bookingAuthority:false};
  return {status:"review",reason:"unrecognized_registration_format",bookingAuthority:false};
}
