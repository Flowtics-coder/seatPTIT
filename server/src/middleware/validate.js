import { HttpError } from '../utils/HttpError.js';

const toDetails = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.code === 'invalid_type' ? 'Giá trị bị thiếu hoặc sai kiểu dữ liệu' : issue.message,
  }));

export const validate = (zodSchema, source = 'body') => (req, _res, next) => {
  const result = zodSchema.safeParse(req[source]);
  if (!result.success) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', toDetails(result.error.issues)));
  }
  req[source] = result.data;
  return next();
};
