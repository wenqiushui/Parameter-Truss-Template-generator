/**
 * 模板验证器接口
 * 定义模板验证的抽象接口，解除验证逻辑与具体实现的耦合
 */

/**
 * 模板验证器接口
 */
export class ITemplateValidator {
  /**
   * 验证模板
   * @param {Object} template - 模板对象
   * @returns {Promise<Object>} 验证结果 {valid: boolean, errors: string[], warnings: string[]}
   */
  async validateTemplate(template) {
    throw new Error('ITemplateValidator.validateTemplate() must be implemented');
  }

  /**
   * 快速验证模板
   * @param {Object} template - 模板对象
   * @returns {boolean} 是否通过验证
   */
  quickValidateTemplate(template) {
    throw new Error('ITemplateValidator.quickValidateTemplate() must be implemented');
  }

  /**
   * 获取模板摘要
   * @param {Object} template - 模板对象
   * @returns {Object} 模板摘要信息
   */
  getTemplateSummary(template) {
    throw new Error('ITemplateValidator.getTemplateSummary() must be implemented');
  }

  /**
   * 获取支持的结构类型
   * @returns {Array<{id: string, name: string, display_name: string}>} 结构类型列表
   */
  getSupportedStructureTypes() {
    throw new Error('ITemplateValidator.getSupportedStructureTypes() must be implemented');
  }

  /**
   * 获取结构类型验证配置
   * @param {string} structureType - 结构类型
   * @returns {Object|null} 验证配置
   */
  getStructureTypeConfig(structureType) {
    throw new Error('ITemplateValidator.getStructureTypeConfig() must be implemented');
  }

  /**
   * 验证模板实例化参数
   * @param {Object} template - 模板对象
   * @param {Object} instanceParams - 实例化参数
   * @returns {Promise<Object>} 验证结果 {valid: boolean, errors: string[]}
   */
  async validateTemplateInstance(template, instanceParams) {
    throw new Error('ITemplateValidator.validateTemplateInstance() must be implemented');
  }

  /**
   * 清除验证缓存
   */
  clearCache() {
    throw new Error('ITemplateValidator.clearCache() must be implemented');
  }
}