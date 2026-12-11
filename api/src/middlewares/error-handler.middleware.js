export default async (err, req, res, next) => {
  let errorObject;
  try {
    // Provider SDKs and service wrappers can reject with plain objects.
    const source = err && typeof err === 'object' ? err : {};
    const message = typeof source.message === 'string'
      ? source.message
      : typeof err === 'string' ? err : '';
    const stack = typeof source.stack === 'string' ? source.stack : '';
    let parsed;
    try {
      parsed = JSON.parse(message);
    } catch {
      parsed = null;
    }

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      errorObject = { ...parsed };
    } else {
      errorObject = {
        message: stack.split('\n')[0] || message || 'Unknown Error Occured',
      };
    }

    // Preserve structured service errors even when there is no Error.stack.
    for (const key of ['userMessage', 'developerMessage', 'statusCode', 'type']) {
      if (errorObject[key] == null && source[key] != null) {
        errorObject[key] = source[key];
      }
    }
    if (!errorObject.path && stack) {
      errorObject.path = stack.split('\n').slice(1).join('\n');
    }

    // compute userMessage
    if (!errorObject.userMessage) {
      if (errorObject.statusCode || source.statusCode) {
        errorObject.userMessage =
          errorObject.message /*|| err.message*/ || 'Unknown Error Occured';
      } else {
        errorObject.userMessage = 'Unknown Error Occured';
      }
    }

    // compute statusCode
    if (!errorObject.statusCode) {
      if (source.statusCode) {
        errorObject.statusCode = source.statusCode;
      } else {
        errorObject.statusCode = 500;
      }
    }

    if (!Number.isInteger(errorObject.statusCode) || errorObject.statusCode < 400 || errorObject.statusCode > 599) {
      errorObject.statusCode = 500;
    }

    // compute developerMessage
    if (!errorObject.developerMessage) {
      switch (errorObject.statusCode) {
        case 400:
          errorObject.developerMessage = 'Bad Request';
          break;
        case 401:
          errorObject.developerMessage = 'Unauthorized';
          break;
        case 403:
          errorObject.developerMessage = 'Forbidden';
          break;
        case 404:
          errorObject.developerMessage = 'Entity not found';
          break;
        case 405:
          errorObject.developerMessage = 'Method not allowed';
          break;
        case 408:
          errorObject.developerMessage = 'User Request Timeout';
          break;
        case 409:
          errorObject.developerMessage = 'Duplicate Entry';
          break;
        case 422:
          errorObject.developerMessage = 'UnProcessable entity';
          break;
        case 426:
          errorObject.developerMessage = 'Login Required';
          break;
        default:
          /* statusCode >= 500 */ errorObject.developerMessage =
            errorObject.message || /*err.message ||*/ 'Unknown Error Occurred';
          break;
      }
    }
  } catch (ex) {
    console.error('Error handler failed:', ex instanceof Error ? ex.name : 'Unknown error');
    errorObject = {
      userMessage: 'Something went wrong',
      statusCode: 500,
      developerMessage: 'Internal server error',
    };
  }
  if (errorObject.message) {
    delete errorObject.message;
  }
  req.errorObject = {
    ...errorObject,
  };
  if (errorObject && errorObject.path) {
    // do not expose "path" field to front-end
    console.error('Error: ', errorObject);
    delete errorObject.path;
  }
  return res
    .status(errorObject.statusCode || 500)
    .send({ error: { ...errorObject } });
};

export const ERROR_TYPES = {
  SUBSCRIPTION: { type: 'subscription', message: 'Operation forbidden' },
};
