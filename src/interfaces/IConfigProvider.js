/**
 * 配置提供者接口
 * 定义配置获取的抽象接口，解除配置系统与业务逻辑的耦合
 */

/**
 * 配置提供者接口
 */
export class IConfigProvider {
  /**
   * 获取结构类型配置
   * @param {string} structureType - 结构类型
   * @returns {Promise<Object>} 结构类型配置
   */
  async getStructureTypeConfig(structureType) {
    throw new Error('IConfigProvider.getStructureTypeConfig() must be implemented');
  }

  /**
   * 获取杆件类型配置
   * @param {string} structureType - 结构类型
   * @param {string} memberType - 杆件类型
   * @returns {Promise<Object>} 杆件类型配置
   */
  async getMemberTypeConfig(structureType, memberType) {
    throw new Error('IConfigProvider.getMemberTypeConfig() must be implemented');
  }

  /**
   * 获取所有杆件类型配置
   * @param {string} structureType - 结构类型
   * @returns {Promise<Object>} 所有杆件类型配置
   */
  async getAllMemberTypeConfigs(structureType) {
    throw new Error('IConfigProvider.getAllMemberTypeConfigs() must be implemented');
  }

  /**
   * 获取策略配置
   * @param {string} strategyType - 策略类型 ('type' | 'connection')
   * @param {string} strategyName - 策略名称
   * @returns {Promise<Object>} 策略配置
   */
  async getStrategyConfig(strategyType, strategyName) {
    throw new Error('IConfigProvider.getStrategyConfig() must be implemented');
  }

  /**
   * 获取连接规则配置
   * @param {string} ruleName - 规则名称
   * @returns {Promise<Object>} 连接规则配置
   */
  async getConnectionRuleConfig(ruleName) {
    throw new Error('IConfigProvider.getConnectionRuleConfig() must be implemented');
  }

  /**
   * 获取支持的结构类型列表
   * @returns {Promise<string[]>} 结构类型列表
   */
  async getSupportedStructureTypes() {
    throw new Error('IConfigProvider.getSupportedStructureTypes() must be implemented');
  }

  /**
   * 获取支持的杆件类型列表
   * @param {string} structureType - 结构类型
   * @returns {Promise<string[]>} 杆件类型列表
   */
  async getSupportedMemberTypes(structureType) {
    throw new Error('IConfigProvider.getSupportedMemberTypes() must be implemented');
  }

  /**
   * 检查配置是否已加载
   * @returns {Promise<boolean>} 是否已加载
   */
  async isLoaded() {
    throw new Error('IConfigProvider.isLoaded() must be implemented');
  }

  /**
   * 等待配置加载完成
   * @returns {Promise<void>}
   */
  async waitForLoad() {
    throw new Error('IConfigProvider.waitForLoad() must be implemented');
  }

  /**
   * 验证配置完整性
   * @returns {Promise<Object>} 验证结果 {valid: boolean, errors: string[]}
   */
  async validateConfiguration() {
    throw new Error('IConfigProvider.validateConfiguration() must be implemented');
  }
}