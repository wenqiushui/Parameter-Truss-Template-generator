/**
 * 模板验证工具 - 使用简化验证器
 * 解决JSON导入问题的临时解决方案
 */

import {
  SimpleValidator,
  validateTemplate as newValidateTemplate,
  quickValidateTemplate as newQuickValidateTemplate,
  getTemplateSummary as newGetTemplateSummary
} from './SimpleValidator.js';

// 创建验证器实例
const validator = new SimpleValidator();

/**
 * 验证模板是否符合schema
 * @param {Object} template - 模板对象
 * @returns {Promise<Object>} {valid: boolean, errors: string[]}
 */
export async function validateTemplate(template) {
  const result = await newValidateTemplate(template);
  // 为了保持向后兼容，只返回 errors 字段
  return {
    valid: result.valid,
    errors: result.errors
  };
}

/**
 * 快速验证模板（只检查关键字段）
 * @param {Object} template - 模板对象
 * @returns {boolean} 是否通过验证
 */
export function quickValidateTemplate(template) {
  return newQuickValidateTemplate(template);
}

/**
 * 获取模板摘要信息
 * @param {Object} template - 模板对象
 * @returns {Object} 模板摘要
 */
export function getTemplateSummary(template) {
  return newGetTemplateSummary(template);
}

// 导出新的验证器类以供高级用户使用
export { SimpleValidator };

// 导出验证器的高级API
export const validatorAPI = {
  // 创建自定义验证器
  createValidator: () => new SimpleValidator(),

  // 获取支持的结构类型
  getSupportedStructureTypes: () => validator.getSupportedStructureTypes(),

  // 获取结构类型配置
  getStructureTypeConfig: (structureType) => validator.getStructureTypeConfig(structureType),

  // 清除缓存
  clearCache: () => validator.clearCache()
};