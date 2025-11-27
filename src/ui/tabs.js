// 标签页切换功能
document.addEventListener('DOMContentLoaded', function() {
  // 获取所有标签和内容面板
  const tabs = document.querySelectorAll('.tab');
  const tabContents = document.querySelectorAll('.tab-content');
  
  // 为每个标签添加点击事件
  tabs.forEach(tab => {
    tab.addEventListener('click', function() {
      // 移除所有标签的active类
      tabs.forEach(t => t.classList.remove('active'));
      // 移除所有内容面板的active类
      tabContents.forEach(content => content.classList.remove('active'));
      
      // 为当前点击的标签添加active类
      this.classList.add('active');
      
      // 获取当前标签对应的面板ID
      const tabId = this.getAttribute('data-tab');
      const targetPanel = document.getElementById(tabId + '-panel');
      
      // 为对应的面板添加active类
      if (targetPanel) {
        targetPanel.classList.add('active');
      }
    });
  });
  
  // 编辑任务面板中的结构类型切换
  const editStructureType = document.getElementById('editStructureType');
  const editTrussParamsGroup = document.getElementById('editTrussParamsGroup');
  const editWallParamsGroup = document.getElementById('editWallParamsGroup');
  
  if (editStructureType) {
    editStructureType.addEventListener('change', function() {
      if (this.value === 'truss') {
        editTrussParamsGroup.style.display = 'block';
        editWallParamsGroup.style.display = 'none';
      } else {
        editTrussParamsGroup.style.display = 'none';
        editWallParamsGroup.style.display = 'block';
      }
    });
  }
  
  // 生成任务面板中的结构类型切换（从加载的模板中获取）
  // 这部分逻辑将在模板加载后执行
  
  // 模板文件加载处理
  const generateTemplateFileInput = document.getElementById('generateTemplateFileInput');
  const generateTemplateInfo = document.getElementById('generateTemplateInfo');
  const generateTemplateName = document.getElementById('generateTemplateName');
  const generateTemplateType = document.getElementById('generateTemplateType');
  const generateTemplateDate = document.getElementById('generateTemplateDate');
  const generateTrussParamsGroup = document.getElementById('generateTrussParamsGroup');
  const generateWallParamsGroup = document.getElementById('generateWallParamsGroup');
  
  if (generateTemplateFileInput) {
    generateTemplateFileInput.addEventListener('change', function(e) {
      const file = e.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = async function(event) {
        try {
          const template = JSON.parse(event.target.result);

          // 验证模板格式
          const { validateTemplate } = await import('../utils/templateValidator.js');
          const validation = validateTemplate(template);

          if (!validation.valid) {
            console.error('模板验证失败:', validation.errors);
            const statusMessage = document.getElementById('generateStatusMessage');
            if (statusMessage) {
              statusMessage.textContent = `模板格式错误: ${validation.errors[0]}`;
              statusMessage.className = 'status-message error';
            }
            return;
          }

          console.log('模板验证通过');

          // 显示模板信息
          if (generateTemplateInfo) {
            // 兼容旧格式
            const templateName = template.name || template.templateName || '未命名模板';
            const structureType = template.structureType || template.type || 'truss';
            const createdDate = template.createdDate || template.timestamp || new Date().toISOString();

            generateTemplateInfo.style.display = 'block';
            generateTemplateName.textContent = `模板名称: ${templateName}`;
            generateTemplateType.textContent = `结构类型: ${structureType === 'truss' ? '桁架' : '墙体'}`;
            generateTemplateDate.textContent = `创建日期: ${createdDate.split('T')[0]}`;

            // 显示桁架类型（如果是桁架）
            if (structureType === 'truss') {
              const generateTrussTypeDisplay = document.getElementById('generateTrussTypeDisplay');
              if (generateTrussTypeDisplay) {
                console.log('模板桁架类型检查:', {
                  'template.type': template.type,
                  'template.trussType': template.trussType,
                  'template.parameters?.trussType': template.parameters?.trussType,
                  '完整的template对象': template
                });

                // 修复桁架类型识别逻辑：优先使用具体的桁架类型，而不是通用的结构类型
                const trussType = template.trussType ||
                                 template.parameters?.trussType ||
                                 (template.type && template.type !== 'truss' ? template.type : null) ||
                                 'warren';

                const trussTypeNames = {
                  'pitched': '斜桁架 (Pitched Truss)',
                  'flat': '平桁架 (Flat Truss)',
                  'warren': '沃伦桁架 (Warren Truss)',
                  'pratt': '普拉特桁架 (Pratt Truss)'
                };
                generateTrussTypeDisplay.textContent = trussTypeNames[trussType] || trussType;
                console.log('设置桁架类型显示:', trussType, '->', generateTrussTypeDisplay.textContent);

                // 存储桁架类型到全局变量，供参数填充时使用
                window.currentTrussType = trussType;

                // 根据桁架类型调整高度参数显示
                const generateHeight1Group = document.getElementById('generateHeight1Group');
                const generateHeight2Group = document.getElementById('generateHeight2Group');
                const generateHeight2Input = document.getElementById('generateHeight2');

                if (trussType === 'pitched') {
                  // 斜桁架：显示两个高度参数
                  if (generateHeight1Group) generateHeight1Group.style.display = 'block';
                  if (generateHeight2Group) generateHeight2Group.style.display = 'block';
                  console.log('斜桁架：显示两个高度参数');
                } else {
                  // 平桁架：隐藏H2，让H1=H2
                  if (generateHeight1Group) generateHeight1Group.style.display = 'block';
                  if (generateHeight2Group) generateHeight2Group.style.display = 'none';

                  // 设置H2等于H1（如果H1有值）
                  const height1Input = document.getElementById('generateHeight1');
                  if (height1Input && generateHeight2Input) {
                    generateHeight2Input.value = height1Input.value;
                    console.log('平桁架：设置H2等于H1:', height1Input.value);
                  }
                  console.log('平桁架：只显示一个高度参数');
                }
              }
            }
          }
          
          // 根据模板类型显示相应的参数组 - 支持新旧格式
          const structureType = template.structureType || template.type || 'truss';
          console.log('显示参数组，结构类型:', structureType);

          if (structureType === 'truss') {
            generateTrussParamsGroup.style.display = 'block';
            generateWallParamsGroup.style.display = 'none';
          } else {
            generateTrussParamsGroup.style.display = 'none';
            generateWallParamsGroup.style.display = 'block';
          }

          // 重置桁架类型显示（如果不是桁架类型）
          if (structureType !== 'truss') {
            const generateTrussTypeDisplay = document.getElementById('generateTrussTypeDisplay');
            if (generateTrussTypeDisplay) {
              generateTrussTypeDisplay.textContent = '-';
            }
          }
          
          // 填充模板中的参数值 - 支持新旧格式
          const templateParams = template.parameters || {};
          const layoutParams = template.layout_params || {};

          // 参数获取优先级：layout_params > parameters > 根节点
          const span = layoutParams?.span || templateParams.span || template.span;
          const height1 = layoutParams?.height1 || templateParams.height1 || template.height1;
          const height2 = layoutParams?.height2 || templateParams.height2 || template.height2;
          const numPanels = layoutParams?.numPanels || templateParams.numPanels || template.numPanels;
          const wallWidth = layoutParams?.width || layoutParams?.wallWidth || templateParams.wallWidth || template.wallWidth;
          const wallHeight = layoutParams?.height || layoutParams?.wallHeight || templateParams.wallHeight || template.wallHeight;
          const studSpacing = layoutParams?.studSpacing || templateParams.studSpacing || template.studSpacing;
          const openingStudSpacing = layoutParams?.openingStudSpacing || templateParams.openingStudSpacing || template.openingStudSpacing;
          const openings = layoutParams?.openings || templateParams.openings || template.openings;

          console.log('模板参数解析结果:', {
            templateParams,
            layoutParams,
            根级参数: { span: template.span, height1: template.height1, height2: template.height2, numPanels: template.numPanels },
            最终参数: { span, height1, height2, numPanels, wallWidth, wallHeight, studSpacing }
          });

          // 桁架参数
          console.log('填充桁架参数:', { span, height1, height2, numPanels });

          if (span) {
            const spanInput = document.getElementById('generateSpan');
            if (spanInput) {
              const oldValue = spanInput.value;
              spanInput.value = span;
              console.log(`设置跨度: ${oldValue} -> ${span} (实际设置: ${spanInput.value})`);
            } else {
              console.error('未找到generateSpan输入框');
            }
          }
          if (height1) {
            const height1Input = document.getElementById('generateHeight1');
            if (height1Input) {
              height1Input.value = height1;
              console.log(`设置高度1: ${height1} -> ${height1Input.value}`);
            } else {
              console.error('未找到generateHeight1输入框');
            }
          }
          if (height2) {
            const height2Input = document.getElementById('generateHeight2');
            if (height2Input) {
              height2Input.value = height2;
              console.log(`设置高度2: ${height2} -> ${height2Input.value}`);
            } else {
              console.error('未找到generateHeight2输入框');
            }
          }

          // 根据桁架类型调整高度参数（在参数填充后）
          const trussType = window.currentTrussType ||
                           template.layout_config?.type ||
                           template.trussType ||
                           template.parameters?.trussType ||
                           (template.type && template.type !== 'truss' ? template.type : null) ||
                           'warren';
          console.log(`参数填充后的桁架类型调整: ${trussType}`);

          if (trussType !== 'pitched' && height1) {
            // 对于平桁架，确保H2等于H1
            const height2Input = document.getElementById('generateHeight2');
            if (height2Input) {
              height2Input.value = height1;
              console.log(`平桁架调整：设置高度2等于高度1: ${height1}`);
            }
          }
          if (numPanels) {
            const numPanelsInput = document.getElementById('generateNumPanels');
            if (numPanelsInput) {
              numPanelsInput.value = numPanels;
              console.log(`设置面元数: ${numPanels} -> ${numPanelsInput.value}`);
            } else {
              console.error('未找到generateNumPanels输入框');
            }
          }
            
            // 墙体参数
          console.log('填充墙体参数:', { wallWidth, wallHeight, studSpacing, openingStudSpacing, openings });

          if (wallWidth) {
            const wallWidthInput = document.getElementById('generateWallWidth');
            if (wallWidthInput) {
              wallWidthInput.value = wallWidth;
              console.log(`设置墙体宽度: ${wallWidth} -> ${wallWidthInput.value}`);
            } else {
              console.error('未找到generateWallWidth输入框');
            }
          }
          if (wallHeight) {
            const wallHeightInput = document.getElementById('generateWallHeight');
            if (wallHeightInput) {
              wallHeightInput.value = wallHeight;
              console.log(`设置墙体高度: ${wallHeight} -> ${wallHeightInput.value}`);
            } else {
              console.error('未找到generateWallHeight输入框');
            }
          }
          if (studSpacing) {
            const studSpacingInput = document.getElementById('generateStudSpacing');
            if (studSpacingInput) {
              studSpacingInput.value = studSpacing;
              console.log(`设置立柱间距: ${studSpacing} -> ${studSpacingInput.value}`);
            } else {
              console.error('未找到generateStudSpacing输入框');
            }
          }
          if (openingStudSpacing) {
            const openingStudSpacingInput = document.getElementById('generateOpeningStudSpacing');
            if (openingStudSpacingInput) {
              openingStudSpacingInput.value = openingStudSpacing;
              console.log(`设置开孔立柱间距: ${openingStudSpacing} -> ${openingStudSpacingInput.value}`);
            } else {
              console.error('未找到generateOpeningStudSpacing输入框');
            }
          }
          if (openings) {
            const openingsInput = document.getElementById('generateOpeningsJson');
            if (openingsInput) {
              openingsInput.value = JSON.stringify(openings, null, 2);
              console.log('设置开孔信息:', openings);
            } else {
              console.error('未找到generateOpeningsJson输入框');
            }
          }
          
          // 同步更新编辑任务面板的参数输入框
          // 桁架参数
          if (span) {
            const editSpanInput = document.getElementById('editSpan');
            if (editSpanInput) editSpanInput.value = span;
          }
          if (height1) {
            const editHeight1Input = document.getElementById('editHeight1');
            if (editHeight1Input) editHeight1Input.value = height1;
          }
          if (height2) {
            const editHeight2Input = document.getElementById('editHeight2');
            if (editHeight2Input) editHeight2Input.value = height2;
          }
          if (numPanels) {
            const editNumPanelsInput = document.getElementById('editNumPanels');
            if (editNumPanelsInput) editNumPanelsInput.value = numPanels;
          }
          
          // 墙体参数
          if (wallWidth) {
            const editWallWidthInput = document.getElementById('editWallWidth');
            if (editWallWidthInput) editWallWidthInput.value = wallWidth;
          }
          if (wallHeight) {
            const editWallHeightInput = document.getElementById('editWallHeight');
            if (editWallHeightInput) editWallHeightInput.value = wallHeight;
          }
          if (studSpacing) {
            const editStudSpacingInput = document.getElementById('editStudSpacing');
            if (editStudSpacingInput) editStudSpacingInput.value = studSpacing;
          }
          if (openingStudSpacing) {
            const editOpeningStudSpacingInput = document.getElementById('editOpeningStudSpacing');
            if (editOpeningStudSpacingInput) editOpeningStudSpacingInput.value = openingStudSpacing;
          }
          if (openings) {
            const editOpeningsInput = document.getElementById('editOpeningsJson');
            if (editOpeningsInput) editOpeningsInput.value = JSON.stringify(openings, null, 2);
          }
          
          // 显示成功消息
          const statusMessage = document.getElementById('generateStatusMessage');
          if (statusMessage) {
            statusMessage.textContent = '模板加载成功！';
            statusMessage.className = 'status-message success';
          }
          
          // 将模板数据存储在全局变量中，供生成使用
          window.currentTemplate = template;

          // 存储桁架类型到全局变量，确保生成时能正确使用
          if (structureType === 'truss') {
            window.currentTrussType = template.layout_config?.type ||
                                     template.trussType ||
                                     template.parameters?.trussType ||
                                     (template.type && template.type !== 'truss' ? template.type : null) ||
                                     'warren';
            console.log('存储当前桁架类型:', window.currentTrussType);
          }

          // 同步更新编辑任务面板中的选择器
          // 更新结构类型选择器
          const editStructureType = document.getElementById('editStructureType');
          if (editStructureType) {
            editStructureType.value = structureType;
            // 触发change事件以更新参数组显示
            editStructureType.dispatchEvent(new Event('change'));
            console.log('更新编辑任务面板结构类型:', structureType);
          }

          // 如果是桁架，更新桁架类型选择器
          if (structureType === 'truss') {
            const editTrussType = document.getElementById('editTrussType');
            const trussType = window.currentTrussType;
            if (editTrussType && trussType) {
              // 检查选项是否存在，如果不存在则添加
              const optionExists = Array.from(editTrussType.options).some(opt => opt.value === trussType);
              if (!optionExists) {
                const option = document.createElement('option');
                option.value = trussType;
                option.textContent = trussType;
                editTrussType.appendChild(option);
              }
              
              editTrussType.value = trussType;
              // 触发change事件以更新高度参数显示
              editTrussType.dispatchEvent(new Event('change'));
              console.log('更新编辑任务面板桁架类型:', trussType);
            }
          }

          // 调试信息：打印模板数据
          console.log('模板加载成功:', template);
          console.log('模板结构类型:', template.structureType || template.type);
          console.log('模板参数:', template.parameters);
          console.log('模板根级参数:', {
            span: template.span,
            height1: template.height1,
            wallWidth: template.wallWidth
          });
          
        } catch (error) {
          console.error('模板解析错误:', error);
          const statusMessage = document.getElementById('generateStatusMessage');
          if (statusMessage) {
            statusMessage.textContent = '模板文件格式错误，请检查文件内容！';
            statusMessage.className = 'status-message error';
          }
        }
      };
      
      reader.readAsText(file);
    });
  }
  
  // 生成模型按钮点击事件
  const generateModelBtn = document.getElementById('generateModel');
  if (generateModelBtn) {
    generateModelBtn.addEventListener('click', function() {
      if (!window.currentTemplate) {
        const statusMessage = document.getElementById('generateStatusMessage');
        if (statusMessage) {
          statusMessage.textContent = '请先加载模板文件！';
          statusMessage.className = 'status-message error';
        }
        return;
      }
      
      // 收集当前参数 - 支持新旧格式
      const template = window.currentTemplate;
      const structureType = template.structureType || template.type || 'truss';

      const currentParams = {
        structureType: structureType,
        span: document.getElementById('generateSpan').value,
        height1: document.getElementById('generateHeight1').value,
        height2: document.getElementById('generateHeight2').value,
        numPanels: document.getElementById('generateNumPanels').value,
        wallWidth: document.getElementById('generateWallWidth').value,
        wallHeight: document.getElementById('generateWallHeight').value,
        studSpacing: document.getElementById('generateStudSpacing').value,
        openingStudSpacing: document.getElementById('generateOpeningStudSpacing').value,
        openings: JSON.parse(document.getElementById('generateOpeningsJson').value || '[]')
      };
      
      // 触发模型生成事件，由主应用处理
      const event = new CustomEvent('generateModel', {
        detail: {
          template: window.currentTemplate,
          parameters: currentParams
        }
      });
      document.dispatchEvent(event);
      
      const statusMessage = document.getElementById('generateStatusMessage');
      if (statusMessage) {
        statusMessage.textContent = '正在生成模型，请稍候...';
        statusMessage.className = 'status-message success';
      }
    });
  }
  
  // 导出结果按钮点击事件已移至 init.js 统一处理
});