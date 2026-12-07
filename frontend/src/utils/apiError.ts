export const parseApiError = (err: any): string => {
  if (err?.response?.status === 401) {
    return 'Authentication failed. Please check your credentials or log in again.';
  }
  if (err?.response?.status === 403) {
    return 'Access denied. You do not have permission to perform this action.';
  }
  if (err?.code === 'ECONNABORTED' || err?.message?.toLowerCase().includes('timeout')) {
    return 'Request timed out while waiting for the server. Please try again.';
  }
  if (err?.code === 'ERR_NETWORK' || err?.message?.includes('Network Error')) {
    return 'Unable to connect to the server. Please check your network connection.';
  }

  // Check for error details array in backend ApiErrorResponse
  const errorObj = err?.response?.data?.error;
  if (errorObj && typeof errorObj === 'object') {
    if (Array.isArray(errorObj.details) && errorObj.details.length > 0) {
      const cleanDetails = errorObj.details
        .filter((d: any) => typeof d === 'string' && !d.includes('Exception') && !d.includes('at com.') && !d.includes('org.springframework'))
        .map((d: any) => String(d).trim());
      if (cleanDetails.length > 0) {
        return cleanDetails.join('; ');
      }
    }
    if (typeof errorObj.message === 'string' && errorObj.message.trim().length > 0) {
      return errorObj.message;
    }
  }

  if (err?.response?.status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }

  // Check top-level details array
  if (Array.isArray(err?.response?.data?.details) && err.response.data.details.length > 0) {
    const clean = err.response.data.details
      .filter((d: any) => typeof d === 'string' && !d.includes('Exception') && !d.includes('at com.') && !d.includes('org.springframework'))
      .map((d: any) => String(d).trim());
    if (clean.length > 0) {
      return clean.join('; ');
    }
  }

  // Check top-level message or error string
  if (typeof err?.response?.data?.message === 'string' && err.response.data.message.trim().length > 0) {
    return err.response.data.message;
  }
  if (typeof err?.response?.data?.error === 'string' && err.response.data.error.trim().length > 0) {
    return err.response.data.error;
  }

  if (typeof err?.message === 'string' && !err.message.includes('Request failed with status code') && err.message.trim().length > 0) {
    return err.message;
  }

  return 'An unexpected error occurred. Please verify your inputs and try again.';
};
